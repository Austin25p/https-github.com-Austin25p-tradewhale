import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldCheck, Crown, CreditCard, Coins, Sparkles, Check, Lock, 
  RefreshCcw, Globe, Zap, Cpu, Volume2, Copy, ExternalLink, 
  AlertCircle, CheckCircle2, ChevronRight, HelpCircle
} from 'lucide-react';
import { audioSystem } from '../lib/audio';
import { toast } from 'react-hot-toast';
import { useAuth } from './AuthProvider';

interface RadarSignal {
  asset: string;
  timeframe: string;
  type: string;
  strength: 'Strong' | 'Medium' | 'Extreme';
  direction: 'Bullish' | 'Bearish';
  status: 'Mitigating' | 'Swept' | 'Pending';
}

const INITIAL_RADAR_SIGNALS: RadarSignal[] = [
  { asset: 'EUR/USD', timeframe: '15m', type: 'Liquidity Sweep', strength: 'Extreme', direction: 'Bullish', status: 'Swept' },
  { asset: 'GBP/USD', timeframe: '1H', type: 'Order Block Mitigation', strength: 'Strong', direction: 'Bearish', status: 'Mitigating' },
  { asset: 'BTC/USD', timeframe: '5m', type: 'iFVG Breakout', strength: 'Extreme', direction: 'Bullish', status: 'Swept' },
  { asset: 'XAU/USD', timeframe: '4H', type: 'Retail Stop Hunt', strength: 'Extreme', direction: 'Bullish', status: 'Pending' },
  { asset: 'USD/JPY', timeframe: '1D', type: 'Premium Zone Distribution', strength: 'Medium', direction: 'Bearish', status: 'Mitigating' },
];

export function PremiumHub({ activeAsset }: { activeAsset: string }) {
  const { user, isPremium: authIsPremium, premiumPlan: authPremiumPlan, premiumActivatedAt: authPremiumActivatedAt, updatePremiumStatus, loading: authLoading } = useAuth();
  
  // Premium State (synced with AuthProvider context)
  const [isPremium, setIsPremium] = useState(false);
  const [premiumPlan, setPremiumPlan] = useState<string | null>(null);
  const [premiumActivatedAt, setPremiumActivatedAt] = useState<string | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  useEffect(() => {
    setIsPremium(authIsPremium);
    setPremiumPlan(authPremiumPlan);
    setPremiumActivatedAt(authPremiumActivatedAt);
    setIsLoadingProfile(authLoading);
  }, [authIsPremium, authPremiumPlan, authPremiumActivatedAt, authLoading]);

  // FMC / Radar SMC tools original state
  const [radarSignals, setRadarSignals] = useState<RadarSignal[]>(INITIAL_RADAR_SIGNALS);
  const [isRefreshingRadar, setIsRefreshingRadar] = useState(false);
  const [selectedMacroEvent, setSelectedMacroEvent] = useState('FOMC');
  const [newsSimulationStep, setNewsSimulationStep] = useState(0);
  const [isSimulatingNews, setIsSimulatingNews] = useState(false);

  // Payment UI states
  const [selectedPlan, setSelectedPlan] = useState<'3month' | '1year' | 'lifetime'>('1year');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'stripe' | 'crypto'>('card');
  
  // Card Form State
  const [cardNumber, setCardNumber] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardFocused, setCardFocused] = useState(false);

  // Crypto state
  const [cryptoCoin, setCryptoCoin] = useState<'btc' | 'eth' | 'usdt'>('usdt');
  const [cryptoTxId, setCryptoTxId] = useState('');
  const [cryptoVerifying, setCryptoVerifying] = useState(false);
  const [cryptoStep, setCryptoStep] = useState<number>(0);

  // Stripe State
  const [stripeProcessing, setStripeProcessing] = useState(false);

  // Audio settings preferences
  const [soundOB, setSoundOB] = useState(true);
  const [soundCHoCH, setSoundCHoCH] = useState(true);
  const [soundSweep, setSoundSweep] = useState(true);

  // Pricing plans details
  const plans = {
    '3month': {
      id: '3month',
      title: 'Quarterly Access',
      price: '$49',
      billing: 'Billed every 3 months',
      savings: null,
      desc: 'Ideal for serious traders looking to test smart money concepts.',
      features: [
        'Essential SMC Suite tools',
        'Standard real-time signals radar',
        'Interactive backtest replay simulator'
      ]
    },
    '1year': {
      id: '1year',
      title: 'Annual Pass',
      price: '$149',
      billing: 'Billed annually',
      savings: 'Save 30%',
      desc: 'Most popular. Access the SMC Multi-Timeframe radar all year round.',
      features: [
        'Full SMC Suite & MTF Radar',
        'Priority real-time signals',
        'Advanced Order Flow simulation',
        'Enhanced AI trading insights'
      ]
    },
    'lifetime': {
      id: 'lifetime',
      title: 'Lifetime Founder',
      price: '$299',
      billing: 'One-time payment',
      savings: 'Best Value',
      desc: 'Never pay again. Permanent access to all present and future VIP suites.',
      features: [
        'Permanent VIP access to all tools',
        'Founders Club future updates free',
        'Full alert sound customization',
        'Unlimited AI Coach feedback sessions',
        'Priority premium support line'
      ]
    }
  } as const;

  // Wallet Addresses
  const wallets = {
    btc: { name: 'Bitcoin (BTC)', address: 'bc1qxy2kg3ut6g3xp7z8uh6m9703ga6kdansxqg03y' },
    eth: { name: 'Ethereum (ERC20)', address: '0x71C7656EC7ab88b098defB751B7401B5f6d14752' },
    usdt: { name: 'Tether (USDT TRC20)', address: 'TR7NHqeVgQA2C49798uTrS4Gi14ssawv12' }
  };

  // Card formatting utilities
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').substring(0, 16);
    const formatted = value.match(/.{1,4}/g)?.join(' ') || value;
    setCardNumber(formatted);
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '').substring(0, 4);
    if (value.length > 2) {
      value = `${value.substring(0, 2)}/${value.substring(2)}`;
    }
    setCardExpiry(value);
  };

  const handleCvvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').substring(0, 3);
    setCardCvv(value);
  };

  const copyAddress = (address: string) => {
    navigator.clipboard.writeText(address);
    toast.success('Address copied to clipboard!');
    audioSystem.play('click_light');
  };

  // Sound triggers
  const playSMCAlertSound = (type: string) => {
    if (!isPremium) {
      toast.error('Sound customization is restricted to VIP members.');
      return;
    }
    if (type === 'ob') {
      audioSystem.play('switch');
      toast.success('🔊 Order Block Mitigation Alert triggered!');
    } else if (type === 'choch') {
      audioSystem.play('success');
      toast.success('🔊 CHoCH Breakout Alert triggered!');
    } else {
      audioSystem.play('error');
      toast.success('🔊 Liquidity Grab Sweep Alert triggered!');
    }
  };

  // Original Radar & Macro Simulation functionalities
  const refreshRadar = () => {
    if (!isPremium) {
      toast.error('Sweep Radar is locked. Upgrade to premium to run multi-timeframe scans.');
      return;
    }
    setIsRefreshingRadar(true);
    setTimeout(() => {
      setRadarSignals([
        { asset: 'EUR/USD', timeframe: '5m', type: 'Retail Stop Hunt', strength: 'Extreme', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Swept' },
        { asset: 'GBP/USD', timeframe: '15m', type: 'Order Block Sweep', strength: 'Strong', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Mitigating' },
        { asset: 'BTC/USD', timeframe: '1H', type: 'iFVG Mitigation', strength: 'Extreme', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Swept' },
        { asset: 'XAU/USD', timeframe: '15m', type: 'Premium Distribution', strength: 'Medium', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Pending' },
        { asset: 'USD/JPY', timeframe: '4H', type: 'Discount Accumulation', strength: 'Strong', direction: Math.random() > 0.5 ? 'Bullish' : 'Bearish', status: 'Mitigating' },
      ]);
      setIsRefreshingRadar(false);
      audioSystem.play('success');
      toast.success('VIP Institutional Radar refreshed!');
    }, 1200);
  };

  const runMacroSimulation = async () => {
    if (!isPremium) {
      toast.error('Order Flow Simulation is a VIP premium feature.');
      return;
    }
    setIsSimulatingNews(true);
    setNewsSimulationStep(1);
    audioSystem.play('switch');

    const stepsCount = 4;
    for (let i = 1; i <= stepsCount; i++) {
      await new Promise(r => setTimeout(r, 1500));
      setNewsSimulationStep(i + 1);
      if (i === 1) audioSystem.play('click_light');
      if (i === 2) audioSystem.play('switch');
      if (i === 3) audioSystem.play('success');
    }
    setIsSimulatingNews(false);
  };

  // Core upgrade logic
  const handleCheckoutSuccess = async (plan: '3month' | '1year' | 'lifetime', method: string) => {
    if (!user) {
      toast.error("Please login or use Guest mode to purchase.");
      return;
    }

    const isGuest = (user as any).isGuest || user.uid === 'guest_user_id';
    const activatedAt = new Date().toISOString();

    try {
      if (isGuest) {
        localStorage.setItem('tradewhale_premium_active', 'true');
        localStorage.setItem('tradewhale_premium_plan', plan);
        localStorage.setItem('tradewhale_premium_activated', activatedAt);
      } else {
        const { doc, setDoc } = await import('firebase/firestore');
        const { db } = await import('../lib/firebase');
        const docRef = doc(db, `users/${user.uid}/profile`, 'settings');
        await setDoc(docRef, {
          isPremium: true,
          premiumPlan: plan,
          premiumActivatedAt: activatedAt
        }, { merge: true });
      }

      setIsPremium(true);
      setPremiumPlan(plan);
      setPremiumActivatedAt(activatedAt);
      await updatePremiumStatus(true, plan, activatedAt);
      
      audioSystem.play('success');
      toast.success(`TradeWhale VIP successfully activated via ${method}!`);
      window.dispatchEvent(new Event('auth_state_changed'));
    } catch (err: any) {
      toast.error(`Failed to activate subscription: ${err.message || err}`);
    }
  };

  // Card Payment Trigger
  const submitCardPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardNumber || !cardName || !cardExpiry || !cardCvv) {
      toast.error('Please complete all card details.');
      return;
    }
    
    const loadingToast = toast.loading('Initializing secure 3D-Secure payment gateway...');
    audioSystem.play('switch');
    
    await new Promise(r => setTimeout(r, 1600));
    toast.loading('Contacting card issuing bank for Visa verification...', { id: loadingToast });
    await new Promise(r => setTimeout(r, 1200));
    toast.loading('Authorizing payment and settling funds...', { id: loadingToast });
    await new Promise(r => setTimeout(r, 1000));
    
    toast.dismiss(loadingToast);
    handleCheckoutSuccess(selectedPlan, 'Visa/Mastercard');
  };

  // Stripe Payment Trigger
  const submitStripePayment = async () => {
    setStripeProcessing(true);
    const loadingToast = toast.loading('Opening secure Stripe Elements session...');
    audioSystem.play('switch');

    await new Promise(r => setTimeout(r, 1200));
    toast.loading('Processing Stripe credit validation...', { id: loadingToast });
    await new Promise(r => setTimeout(r, 1000));
    toast.loading('SMC Membership registered in Stripe Webhook...', { id: loadingToast });
    await new Promise(r => setTimeout(r, 1000));

    toast.dismiss(loadingToast);
    setStripeProcessing(false);
    handleCheckoutSuccess(selectedPlan, 'Stripe Express');
  };

  // Crypto Payment Trigger
  const submitCryptoPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cryptoTxId.trim()) {
      toast.error('Please enter the transaction TXID / Hash to proceed.');
      return;
    }
    
    setCryptoVerifying(true);
    setCryptoStep(1);
    audioSystem.play('click_light');

    // Multi-step blockchain check simulation
    await new Promise(r => setTimeout(r, 1400));
    setCryptoStep(2);
    audioSystem.play('switch');

    await new Promise(r => setTimeout(r, 1400));
    setCryptoStep(3);
    audioSystem.play('success');

    await new Promise(r => setTimeout(r, 1000));
    
    setCryptoVerifying(false);
    setCryptoStep(0);
    setCryptoTxId('');
    handleCheckoutSuccess(selectedPlan, `${cryptoCoin.toUpperCase()} Blockchain Transfer`);
  };

  // Membership cancel / reset simulation for testing
  const handleResetMembership = async () => {
    if (!user) return;
    const isGuest = (user as any).isGuest || user.uid === 'guest_user_id';
    
    const loadingToast = toast.loading('Reverting account to Free tier...');
    await new Promise(r => setTimeout(r, 1000));

    if (isGuest) {
      localStorage.removeItem('tradewhale_premium_active');
      localStorage.removeItem('tradewhale_premium_plan');
      localStorage.removeItem('tradewhale_premium_activated');
    } else {
      const { doc, setDoc } = await import('firebase/firestore');
      const { db } = await import('../lib/firebase');
      const docRef = doc(db, `users/${user.uid}/profile`, 'settings');
      await setDoc(docRef, {
        isPremium: false,
        premiumPlan: null,
        premiumActivatedAt: null
      }, { merge: true });
    }

    setIsPremium(false);
    setPremiumPlan(null);
    setPremiumActivatedAt(null);
    await updatePremiumStatus(false, null, null);
    toast.success('Membership reset to Free tier successfully!', { id: loadingToast });
    window.dispatchEvent(new Event('auth_state_changed'));
  };

  const smoothScrollToCheckout = () => {
    document.getElementById('vip-upgrade-terminal')?.scrollIntoView({ behavior: 'smooth' });
    audioSystem.play('click_light');
  };

  if (isLoadingProfile) {
    return (
      <div className="flex h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <RefreshCcw className="w-8 h-8 text-blue-500 animate-spin" />
          <p className="text-sm font-semibold text-gray-500">Retrieving VIP Membership files...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10 max-w-7xl mx-auto px-1 sm:px-4 py-2">
      
      {/* HEADER HERO AREA */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-900 via-[#0B1528] to-[#0A0E1A] text-white p-6 md:p-10 shadow-2xl border border-blue-500/10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.15),transparent_60%)] pointer-events-none" />
        <div className="absolute top-0 right-0 p-8 opacity-10 hidden lg:block pointer-events-none">
          <Crown size={220} className="text-amber-400 rotate-12" />
        </div>
        
        <div className="max-w-2xl text-left relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/15 border border-amber-500/30 rounded-full text-amber-400 text-xs font-bold tracking-widest uppercase">
            <Crown size={14} className="animate-bounce" />
            Institutional Premium Club
          </div>
          
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-blue-100 to-amber-200 bg-clip-text text-transparent">
            {isPremium ? "Welcome Back to TradeWhale VIP!" : "Unlock Smart Money Concepts (SMC) Suite"}
          </h1>
          
          <p className="text-gray-300 text-sm md:text-base leading-relaxed">
            Gain access to high-conviction order block mitigation scans, real-time stop hunt triggers, multi-timeframe liquidity sweep tickers, and institutional correlation divergence tracking.
          </p>

          <div className="pt-2 flex flex-wrap gap-4 items-center">
            {isPremium ? (
              <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl px-5 py-3 shadow-inner">
                <CheckCircle2 className="text-emerald-400 w-5 h-5 flex-shrink-0" />
                <div className="text-left">
                  <p className="text-xs text-emerald-400/80 font-bold uppercase tracking-wider">Account Tier</p>
                  <p className="text-sm font-black text-white">VIP Active ({plans[premiumPlan as '3month' | '1year' | 'lifetime']?.title || 'Founder'})</p>
                </div>
              </div>
            ) : (
              <button 
                onClick={smoothScrollToCheckout}
                className="px-6 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-[#0c0e12] font-extrabold text-sm rounded-2xl transition-all shadow-[0_4px_20px_rgba(245,158,11,0.3)] active:scale-95"
              >
                Upgrade Account Now
              </button>
            )}

            {isPremium && (
              <button
                onClick={handleResetMembership}
                className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-semibold rounded-xl transition-colors"
              >
                Simulate Free Tier (Test)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* CORE PLANS & BILLING TERMINAL */}
      <div id="vip-upgrade-terminal" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 text-left">
        
        {/* LEFT PORTION: PLANS & CHECKOUT */}
        <div className="lg:col-span-7 space-y-6">
          {!isPremium ? (
            <div className="glass-panel p-6 border border-gray-100 dark:border-white/5 rounded-3xl space-y-6">
              <div>
                <h2 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="text-blue-500" /> 1. Select Your Subscription Plan
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Choose a subscription plan. Founder plans include lifetime permanent upgrades.
                </p>
              </div>

              {/* Plans Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {(Object.keys(plans) as Array<keyof typeof plans>).map((key) => {
                  const plan = plans[key];
                  const isSelected = selectedPlan === key;
                  const isBestValue = plan.savings === 'Best Value';
                  
                  return (
                    <div
                      key={key}
                      onClick={() => {
                        setSelectedPlan(key);
                        audioSystem.play('click_light');
                      }}
                      className={`relative p-5 rounded-3xl cursor-pointer border-2 transition-all flex flex-col justify-between h-auto shadow-sm ${
                        isSelected 
                          ? 'border-blue-500 dark:border-blue-400 bg-blue-500/[0.04] dark:bg-blue-500/[0.02] shadow-[0_10px_30px_rgba(59,130,246,0.06)]' 
                          : 'border-gray-200 dark:border-white/5 hover:border-gray-300 dark:hover:border-white/10 bg-white/40 dark:bg-black/10'
                      }`}
                    >
                      {/* Highlight Tag */}
                      {plan.savings && (
                        <span className={`absolute -top-3 right-6 font-black text-[10px] px-3 py-1 rounded-full uppercase tracking-wider shadow-sm ${
                          isBestValue
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black'
                            : 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white'
                        }`}>
                          {plan.savings}
                        </span>
                      )}

                      <div className="space-y-4">
                        <div className="space-y-1">
                          <span className="text-[11px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest block">
                            {plan.title}
                          </span>
                          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed min-h-[40px]">
                            {plan.desc}
                          </p>
                        </div>

                        {/* Price Display */}
                        <div className="flex items-baseline gap-1 py-1">
                          <span className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                            {plan.price}
                          </span>
                          <span className="text-xs text-gray-400 dark:text-gray-500 font-semibold">
                            {plan.id === 'lifetime' ? '/one-time' : plan.id === '3month' ? '/3mo' : '/yr'}
                          </span>
                        </div>

                        {/* Divider */}
                        <div className="border-t border-gray-100 dark:border-white/5 my-1" />

                        {/* Plan Features */}
                        <ul className="space-y-2 py-1">
                          {plan.features.map((feature, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-xs text-gray-600 dark:text-gray-300">
                              <Check size={14} className="text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" />
                              <span className="leading-tight">{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Select Action Indicator */}
                      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/5 flex items-center justify-between">
                        <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                          {plan.billing}
                        </span>
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                          isSelected 
                            ? 'border-blue-500 dark:border-blue-400 bg-blue-500 dark:bg-blue-400' 
                            : 'border-gray-300 dark:border-white/10'
                        }`}>
                          {isSelected && <Check size={12} className="text-white stroke-[3]" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PAYMENT TERMINAL SECTIONS */}
              <div className="border-t border-gray-100 dark:border-white/5 pt-6 space-y-4">
                <div>
                  <h3 className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
                    <CreditCard size={16} className="text-blue-500" /> 2. Complete Payment Method
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Your transactions are secure and encrypted. Upgrade completes instantly.
                  </p>
                </div>

                {/* Tab selector */}
                <div className="flex p-1 bg-gray-100 dark:bg-white/5 rounded-xl border border-gray-200/50 dark:border-white/5">
                  <button
                    onClick={() => { setPaymentMethod('card'); audioSystem.play('click_light'); }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
                      paymentMethod === 'card' 
                        ? 'bg-white dark:bg-[#1C1C1E] text-gray-900 dark:text-white shadow-sm' 
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    <CreditCard size={14} />
                    Visa Card
                  </button>
                  <button
                    onClick={() => { setPaymentMethod('stripe'); audioSystem.play('click_light'); }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
                      paymentMethod === 'stripe' 
                        ? 'bg-white dark:bg-[#1C1C1E] text-gray-900 dark:text-white shadow-sm' 
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    <Zap size={14} className="text-indigo-500 fill-indigo-500" />
                    Stripe Checkout
                  </button>
                  <button
                    onClick={() => { setPaymentMethod('crypto'); audioSystem.play('click_light'); }}
                    className={`flex-1 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all ${
                      paymentMethod === 'crypto' 
                        ? 'bg-white dark:bg-[#1C1C1E] text-gray-900 dark:text-white shadow-sm' 
                        : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    <Coins size={14} className="text-amber-500" />
                    Crypto Transfer
                  </button>
                </div>

                {/* TAB 1: CARD FORM */}
                {paymentMethod === 'card' && (
                  <form onSubmit={submitCardPayment} className="space-y-4 pt-2">
                    
                    {/* Live Visual Card Preview */}
                    <div className="relative w-full h-44 bg-gradient-to-tr from-blue-700 via-blue-900 to-indigo-950 rounded-2xl p-5 text-white flex flex-col justify-between overflow-hidden shadow-lg border border-white/10">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.3),transparent_70%)] pointer-events-none" />
                      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                        <CreditCard size={120} />
                      </div>
                      
                      <div className="flex justify-between items-start relative z-10">
                        <div className="flex items-center gap-2">
                          <Crown size={18} className="text-amber-400" />
                          <span className="font-mono text-xs font-bold tracking-widest text-blue-200">TRADEWHALE VIP</span>
                        </div>
                        <span className="font-sans font-black text-lg italic text-blue-100">VISA</span>
                      </div>

                      <div className="my-2 relative z-10">
                        <p className="font-mono text-lg sm:text-xl font-bold tracking-[0.25em]">
                          {cardNumber || '•••• •••• •••• ••••'}
                        </p>
                      </div>

                      <div className="flex justify-between items-end relative z-10">
                        <div className="text-left font-mono">
                          <p className="text-[8px] text-blue-300 uppercase tracking-wider font-semibold">Card Holder</p>
                          <p className="text-xs uppercase font-bold tracking-wider truncate max-w-[180px]">{cardName || 'YOUR FULL NAME'}</p>
                        </div>
                        <div className="flex gap-4 font-mono text-right">
                          <div>
                            <p className="text-[8px] text-blue-300 uppercase tracking-wider font-semibold">Expires</p>
                            <p className="text-xs font-bold">{cardExpiry || 'MM/YY'}</p>
                          </div>
                          <div>
                            <p className="text-[8px] text-blue-300 uppercase tracking-wider font-semibold">CVV</p>
                            <p className="text-xs font-bold">{cardCvv || '•••'}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Inputs */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Cardholder Name</label>
                        <input
                          type="text"
                          required
                          value={cardName}
                          onChange={(e) => setCardName(e.target.value)}
                          placeholder="Johnathan Doe"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-gray-200 dark:border-white/10 bg-white/50 dark:bg-[#1A1A1B] text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Card Number</label>
                        <input
                          type="text"
                          required
                          value={cardNumber}
                          onChange={handleCardNumberChange}
                          placeholder="4111 2222 3333 4444"
                          className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-gray-200 dark:border-white/10 bg-white/50 dark:bg-[#1A1A1B] text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Expiration Date</label>
                          <input
                            type="text"
                            required
                            value={cardExpiry}
                            onChange={handleExpiryChange}
                            placeholder="MM/YY"
                            className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-gray-200 dark:border-white/10 bg-white/50 dark:bg-[#1A1A1B] text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none text-center"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Security Code (CVV)</label>
                          <input
                            type="password"
                            required
                            value={cardCvv}
                            onChange={handleCvvChange}
                            placeholder="•••"
                            className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-gray-200 dark:border-white/10 bg-white/50 dark:bg-[#1A1A1B] text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none text-center"
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm rounded-xl transition-all shadow-md active:scale-[0.99] flex items-center justify-center gap-2"
                    >
                      <ShieldCheck size={16} />
                      Complete Checkout ({plans[selectedPlan].price})
                    </button>
                  </form>
                )}

                {/* TAB 2: STRIPE */}
                {paymentMethod === 'stripe' && (
                  <div className="space-y-4 pt-2 text-center border border-dashed border-gray-200 dark:border-white/10 rounded-2xl p-5 bg-gray-50/50 dark:bg-white/[0.01]">
                    <div className="flex flex-col items-center gap-2">
                      <div className="h-10 w-24 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-black italic tracking-wider text-sm shadow-md">
                        stripe
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xs mt-2">
                        Stripe handles the card validation and instant settlement on secure remote payment layers. Click below to proceed securely.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <div className="bg-white dark:bg-[#151516] border border-gray-200 dark:border-white/5 p-4 rounded-xl text-left text-xs space-y-2">
                        <div className="flex justify-between font-bold">
                          <span className="text-gray-500">Service</span>
                          <span className="text-gray-900 dark:text-white">TradeWhale VIP ({plans[selectedPlan].title})</span>
                        </div>
                        <div className="flex justify-between font-bold">
                          <span className="text-gray-500">Security</span>
                          <span className="text-emerald-500 flex items-center gap-1">🔒 Stripe Secure API Verified</span>
                        </div>
                        <div className="border-t border-gray-100 dark:border-white/5 pt-2 flex justify-between font-black text-sm">
                          <span className="text-gray-900 dark:text-white">Total Charge</span>
                          <span className="text-blue-500 dark:text-blue-400">{plans[selectedPlan].price}</span>
                        </div>
                      </div>

                      <button
                        onClick={submitStripePayment}
                        disabled={stripeProcessing}
                        className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {stripeProcessing ? (
                          <RefreshCcw size={16} className="animate-spin" />
                        ) : (
                          <Zap size={16} className="fill-white" />
                        )}
                        {stripeProcessing ? 'Processing Stripe...' : `Pay via Stripe Checkout`}
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 3: CRYPTO */}
                {paymentMethod === 'crypto' && (
                  <form onSubmit={submitCryptoPayment} className="space-y-4 pt-2">
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">1. Choose Coin</label>
                        <div className="grid grid-cols-3 gap-2">
                          {(['usdt', 'btc', 'eth'] as const).map((coin) => (
                            <button
                              key={coin}
                              type="button"
                              onClick={() => { setCryptoCoin(coin); audioSystem.play('click_light'); }}
                              className={`py-2 text-xs font-bold rounded-xl border transition-all uppercase ${
                                cryptoCoin === coin 
                                  ? 'border-amber-500 bg-amber-500/10 text-amber-500' 
                                  : 'border-gray-200 dark:border-white/5 text-gray-500 hover:border-gray-300 dark:hover:border-white/10'
                              }`}
                            >
                              {coin}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Display address card */}
                      <div className="p-4 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/5 space-y-3.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-gray-400 font-bold uppercase tracking-wider">Send exact amount</span>
                          <span className="font-mono text-amber-500 font-black">{plans[selectedPlan].price} equivalent</span>
                        </div>

                        {/* Inline custom SVG QR Code representation */}
                        <div className="flex justify-center py-2 bg-white rounded-xl max-w-[120px] mx-auto shadow-inner border border-gray-100">
                          <svg width="80" height="80" viewBox="0 0 100 100" className="text-gray-900 fill-current">
                            <rect width="100" height="100" fill="white" />
                            {/* Static mock QR Grid */}
                            <path d="M5,5 h25 v25 h-25 z M12,12 h11 v11 h-11 z" />
                            <path d="M65,5 h25 v25 h-25 z M72,12 h11 v11 h-11 z" />
                            <path d="M5,65 h25 v25 h-25 z M12,72 h11 v11 h-11 z" />
                            <rect x="40" y="5" width="10" height="10" />
                            <rect x="50" y="15" width="10" height="10" />
                            <rect x="40" y="30" width="15" height="15" />
                            <rect x="5" y="40" width="10" height="10" />
                            <rect x="20" y="50" width="10" height="10" />
                            <rect x="35" y="50" width="10" height="10" />
                            <rect x="55" y="45" width="10" height="10" />
                            <rect x="45" y="65" width="15" height="15" />
                            <rect x="70" y="40" width="10" height="10" />
                            <rect x="80" y="55" width="15" height="15" />
                            <rect x="65" y="75" width="10" height="10" />
                            <rect x="85" y="80" width="10" height="10" />
                          </svg>
                        </div>

                        <div className="space-y-1">
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{wallets[cryptoCoin].name} Deposit Address</p>
                          <div className="flex gap-2 items-center">
                            <span className="font-mono text-[10px] bg-white dark:bg-[#1E1E1F] border border-gray-200 dark:border-white/5 p-2 rounded-lg flex-1 overflow-x-auto select-all cursor-pointer whitespace-nowrap text-gray-900 dark:text-gray-200">
                              {wallets[cryptoCoin].address}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyAddress(wallets[cryptoCoin].address)}
                              className="p-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 rounded-lg border border-blue-500/20 transition-colors"
                              title="Copy Address"
                            >
                              <Copy size={14} />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Transaction hash confirmation input */}
                      <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">2. Paste TxID / Hash for verification</label>
                        <input
                          type="text"
                          required
                          value={cryptoTxId}
                          onChange={(e) => setCryptoTxId(e.target.value)}
                          placeholder="0xbf2c8a74e5318d1839... or TR7N..."
                          className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-gray-200 dark:border-white/10 bg-white/50 dark:bg-[#1A1A1B] text-gray-900 dark:text-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none"
                        />
                      </div>
                    </div>

                    {cryptoVerifying ? (
                      <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl space-y-3">
                        <div className="flex justify-between items-center text-xs font-mono text-amber-500 font-bold">
                          <span className="flex items-center gap-1.5 animate-pulse">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Verifying on Blockchain Network...
                          </span>
                          <span>{cryptoStep}/3 Confirmations</span>
                        </div>
                        <div className="h-1.5 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-amber-500 transition-all duration-1000" 
                            style={{ width: `${(cryptoStep / 3) * 100}%` }} 
                          />
                        </div>
                        <div className="text-[10px] text-gray-500 font-mono space-y-0.5">
                          <p className={cryptoStep >= 1 ? 'text-emerald-400 font-bold' : ''}>[1] Ingested hash matching mempool blocks... {cryptoStep >= 1 ? '✓ FOUND' : 'PENDING'}</p>
                          <p className={cryptoStep >= 2 ? 'text-emerald-400 font-bold' : ''}>[2] Awaiting ledger nodes threshold approval... {cryptoStep >= 2 ? '✓ RECEIVED' : 'PENDING'}</p>
                          <p className={cryptoStep >= 3 ? 'text-emerald-400 font-bold' : ''}>[3] Securing account database registration... {cryptoStep >= 3 ? '✓ SUCCESS' : 'PENDING'}</p>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="submit"
                        className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-[#0c0e12] font-black text-sm rounded-xl transition-all shadow-md active:scale-[0.99] flex items-center justify-center gap-2"
                      >
                        <ShieldCheck size={16} />
                        Verify Blockchain Transfer
                      </button>
                    )}
                  </form>
                )}
              </div>
            </div>
          ) : (
            <div className="glass-panel p-6 border border-emerald-500/20 rounded-3xl bg-gradient-to-tr from-emerald-500/[0.02] to-transparent space-y-6">
              <div className="flex flex-col items-center text-center space-y-3.5 py-6">
                <div className="p-3 bg-emerald-500/10 rounded-full text-emerald-400 border border-emerald-500/20">
                  <ShieldCheck size={40} className="stroke-[1.5]" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-gray-900 dark:text-white">Your Premium Account is Active!</h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1">
                    You have full founder access to the institutional Smart Money Concepts (SMC) suite. Enjoy real-time liquidity scans.
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#151516] border border-gray-100 dark:border-white/5 p-4 rounded-2xl text-xs space-y-2.5">
                <div className="flex justify-between font-bold">
                  <span className="text-gray-500">Subscription Status</span>
                  <span className="text-emerald-500 uppercase tracking-wider font-extrabold">Active (Live)</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-gray-500">Tier Selected</span>
                  <span className="text-gray-900 dark:text-white font-extrabold">{plans[premiumPlan as '3month' | '1year' | 'lifetime']?.title || 'Founder Access'}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-gray-500">Payment Channel</span>
                  <span className="text-gray-900 dark:text-white font-mono">Synced Secured Protocol</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-gray-500">Activation Date</span>
                  <span className="text-gray-900 dark:text-white font-mono">{premiumActivatedAt ? new Date(premiumActivatedAt).toLocaleDateString() : 'Instant'}</span>
                </div>
              </div>
              
              <div className="p-3 bg-blue-500/5 rounded-xl border border-blue-500/10 text-blue-500 text-xs flex gap-2 items-start leading-relaxed">
                <Sparkles size={14} className="shrink-0 mt-0.5" />
                <p>
                  <strong>All VIP tools unlocked:</strong> Scroll right or explore the menus below to utilize the sweep radar, SMT correlations, and macroeconomic simulations.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PORTION: PREMIUM VIP SUITE PREVIEW (LOCKED FOR FREE, ACTIVE FOR PREMIUM) */}
        <div className="lg:col-span-5 relative space-y-6">
          <div className="glass-panel p-5 border border-gray-100 dark:border-white/5 rounded-3xl h-full flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
                  <Crown size={16} className="text-amber-500" /> Premium VIP Benefits
                </h3>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  isPremium ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-500'
                }`}>
                  {isPremium ? '★ ALL UNLOCKED' : '★ 100% EXCLUSIVE'}
                </span>
              </div>

              <div className="space-y-3 text-xs leading-relaxed">
                <div className="flex gap-3 items-start">
                  <div className="p-1 bg-blue-500/10 text-blue-500 rounded mt-0.5">
                    <Check size={12} />
                  </div>
                  <div>
                    <strong className="text-gray-900 dark:text-white">Multi-Timeframe Sweep Radar</strong>
                    <p className="text-gray-500 dark:text-gray-400 text-[11px]">Real-time scanning of major pairs to detect retail stop runs and order flow mitigations.</p>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <div className="p-1 bg-blue-500/10 text-blue-500 rounded mt-0.5">
                    <Check size={12} />
                  </div>
                  <div>
                    <strong className="text-gray-900 dark:text-white">SMT Correlation Divergence Map</strong>
                    <p className="text-gray-500 dark:text-gray-400 text-[11px]">Identify structural market divergences between correlated pairs (EURUSD vs GBPUSD).</p>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <div className="p-1 bg-blue-500/10 text-blue-500 rounded mt-0.5">
                    <Check size={12} />
                  </div>
                  <div>
                    <strong className="text-gray-900 dark:text-white">Macro Order Flow Simulator</strong>
                    <p className="text-gray-500 dark:text-gray-400 text-[11px]">Simulate the market makers' manipulation phases during key releases (FOMC, CPI, NFP).</p>
                  </div>
                </div>

                <div className="flex gap-3 items-start">
                  <div className="p-1 bg-blue-500/10 text-blue-500 rounded mt-0.5">
                    <Check size={12} />
                  </div>
                  <div>
                    <strong className="text-gray-900 dark:text-white">VIP Soundboard Customizer</strong>
                    <p className="text-gray-500 dark:text-gray-400 text-[11px]">Configure high-fidelity audio triggers for Order Blocks, BOS, and sweeps.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-gray-100 dark:border-white/5 pt-4">
              <div className="p-4 bg-[#f0f4ff] dark:bg-white/[0.01] rounded-2xl border border-gray-200/50 dark:border-white/5 space-y-2">
                <div className="flex justify-between items-center text-xs text-gray-500 dark:text-gray-400">
                  <span>Membership Guarantee</span>
                  <ShieldCheck size={14} className="text-blue-500" />
                </div>
                <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-normal">
                  All subscription plans are covered under a fully guaranteed refund policy. Payments are processed securely via SSL.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* VIP INSTITUTIONAL SMC TOOLS (BLURRY LOCK OVERLAY FOR FREE ACCOUNTS) */}
      <div className="relative border-t border-gray-100 dark:border-white/5 pt-10">
        
        {/* FROSTED GLASS BLUR LOCK SCREEN */}
        <AnimatePresence>
          {!isPremium && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center backdrop-blur-md bg-white/40 dark:bg-black/45 rounded-3xl p-6 text-center"
            >
              <div className="max-w-md p-6 bg-white dark:bg-[#151516] border border-gray-200 dark:border-white/5 rounded-3xl shadow-2xl flex flex-col items-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20">
                  <Lock size={20} className="animate-pulse" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-black text-gray-900 dark:text-white">VIP Institutional Suite Locked</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-normal">
                    Complete the Premium upgrade above (via Visa, Stripe, or Crypto) to dynamically unlock these active real-time SMC charts, scan tickers, and order flow simulations.
                  </p>
                </div>
                <button
                  onClick={smoothScrollToCheckout}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95"
                >
                  Unlock VIP Access Now
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2 mb-6 text-left">
          <span className="text-[11px] font-black text-blue-500 uppercase tracking-widest flex items-center gap-1.5">
            <Zap size={12} className="fill-blue-500" />
            VIP SMC Workspace
          </span>
          <h2 className="text-xl font-black text-gray-900 dark:text-white">Smart Money Concepts Institutional Console</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Advanced proprietary trading monitors. Complete with multi-timeframe liquidity sweep triggers and SMT core divergence maps.
          </p>
        </div>

        {/* ORIGINAL 4 VIP SECTIONS */}
        <div className="grid grid-cols-1 lg:grid-cols-6 gap-6 text-left">
          {/* 1. VIP SMC Radar Ticker */}
          <div className="lg:col-span-3 glass-panel p-5 border border-amber-500/10 rounded-2xl relative overflow-hidden flex flex-col h-[520px]">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
              <Globe size={150} className="text-amber-400" />
            </div>
            <div className="flex justify-between items-center mb-4 shrink-0">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Globe size={16} className="text-amber-400" /> VIP Multi-Timeframe Sweep Radar
              </h3>
              <button
                onClick={refreshRadar}
                disabled={isRefreshingRadar}
                className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 rounded border border-amber-500/20 transition-colors flex items-center gap-1.5 text-xs font-bold"
              >
                <RefreshCcw size={12} className={isRefreshingRadar ? 'animate-spin' : ''} />
                Scan
              </button>
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Real-time proprietary scan mapping multi-timeframe liquidity zones, stop hunt points, and inner order flow mitigation vectors.
            </p>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-hide">
              {radarSignals.map((sig, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-gray-50/50 dark:bg-white/[0.02] border border-white/5 flex justify-between items-center hover:border-amber-500/20 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg font-bold text-xs ${
                      sig.direction === 'Bullish'
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-red-500/10 text-red-400'
                    }`}>
                      {sig.asset}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-gray-900 dark:text-white">{sig.type}</span>
                      <span className="text-[10px] text-gray-500 font-mono">Timeframe: {sig.timeframe} • Strength: {sig.strength}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      sig.status === 'Swept'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : sig.status === 'Mitigating'
                        ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                    }`}>
                      {sig.status}
                    </span>
                    <span className={`text-xs font-mono font-bold ${sig.direction === 'Bullish' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {sig.direction === 'Bullish' ? '↑ LONG' : '↓ SHORT'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. ICT PO3 AMD Phase Analyzer & Divergence Scanner */}
          <div className="lg:col-span-3 glass-panel p-5 border border-white/5 rounded-2xl relative overflow-hidden flex flex-col h-[520px]">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2 shrink-0">
              <Zap size={16} className="text-blue-400" /> ICT Power of 3 (PO3) & Divergence Map
            </h3>

            <div className="space-y-4 flex-1 overflow-y-auto scrollbar-hide pr-1">
              {/* SMT Divergence Tracker */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-blue-500/5 to-indigo-500/5 border border-blue-500/10">
                <h4 className="text-xs font-bold text-blue-400 mb-2 uppercase tracking-wider">SMT Correlation Divergence Scan</h4>
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-400">EURUSD vs GBPUSD</span>
                    <span className="text-emerald-400 font-bold bg-emerald-400/10 px-2 py-0.5 rounded text-[10px]">🟢 BULLISH SMT DIVERGENCE DETECTED</span>
                  </div>
                  <p className="text-[10px] text-gray-500 leading-relaxed">
                    GBPUSD broke historical daily swing low while EURUSD sustained support. This confirms high-conviction institutional accumulation of Longs.
                  </p>
                </div>
              </div>

              {/* ICT PO3 Diagram */}
              <div className="p-4 rounded-xl bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
                <h4 className="text-xs font-bold text-gray-900 dark:text-white mb-3 uppercase tracking-wider">EUR/USD Power of 3 (PO3) Analysis</h4>
                
                <div className="relative h-16 w-full bg-black/30 rounded-xl border border-white/5 flex items-center justify-between px-6 mb-3">
                  {/* ACCUMULATION */}
                  <div className="flex flex-col items-center relative">
                    <div className="w-4 h-4 rounded-full bg-blue-500 animate-pulse flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-white"></div>
                    </div>
                    <span className="text-[10px] font-bold text-blue-400 mt-1">Accumulation</span>
                  </div>

                  <div className="h-0.5 flex-1 bg-gradient-to-r from-blue-500 to-red-500/60 mx-2"></div>

                  {/* MANIPULATION */}
                  <div className="flex flex-col items-center relative">
                    <div className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center animate-[bounce_1.5s_infinite]">
                      <div className="w-2 h-2 rounded-full bg-white"></div>
                    </div>
                    <span className="text-[10px] font-bold text-red-400 mt-1">Manipulation</span>
                  </div>

                  <div className="h-0.5 flex-1 bg-gradient-to-r from-red-500/60 to-emerald-500 mx-2"></div>

                  {/* DISTRIBUTION */}
                  <div className="flex flex-col items-center relative">
                    <div className="w-4 h-4 rounded-full bg-gray-500 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-white"></div>
                    </div>
                    <span className="text-[10px] font-bold text-gray-500 mt-1">Distribution</span>
                  </div>
                </div>

                <div className="p-2.5 bg-red-500/5 rounded-xl border border-red-500/10 text-red-400 text-xs">
                  <span className="font-bold">🚨 CURRENT STATE: MANIPULATION PHASE</span>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                    Market makers are actively hunting retail stops below 1.08200 to mitigate key daily Bullish Order Blocks. Prepare for sudden upward expansion.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Macroeconomic SMC Reaction Simulator */}
          <div className="lg:col-span-4 glass-panel p-5 border border-white/5 rounded-2xl relative overflow-hidden flex flex-col h-[320px]">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
              <Cpu size={120} className="text-indigo-400" />
            </div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
              <Cpu size={16} className="text-indigo-400" /> Macro Institutional Order Flow Simulator
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Simulate the instant, step-by-step smart money manipulation and expansion cycles following major macroeconomic announcements.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 items-stretch flex-1 min-h-0">
              <div className="w-full sm:w-1/3 flex flex-col justify-center space-y-3 shrink-0">
                <div>
                  <label className="block text-[10px] font-medium text-gray-400 mb-1 uppercase tracking-wider">Macro Event</label>
                  <select
                    value={selectedMacroEvent}
                    onChange={(e) => { setSelectedMacroEvent(e.target.value); setNewsSimulationStep(0); }}
                    className="w-full p-2.5 rounded-xl bg-gray-55 dark:bg-white/[0.03] border border-white/10 text-xs font-bold text-gray-900 dark:text-white"
                  >
                    <option value="FOMC">FOMC Rate Change</option>
                    <option value="CPI">CPI Inflation surprise (+0.4%)</option>
                    <option value="NFP">NFP Unemployment surprise</option>
                  </select>
                </div>

                <button
                  onClick={runMacroSimulation}
                  disabled={isSimulatingNews}
                  className="py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition-all shadow-[0_0_12px_rgba(99,102,241,0.25)] flex items-center justify-center gap-1.5 active:scale-[0.98]"
                >
                  <Sparkles size={12} />
                  {isSimulatingNews ? 'Simulating...' : 'Run SMC Simulation'}
                </button>
              </div>

              <div className="flex-1 bg-black/40 rounded-xl border border-white/5 p-4 overflow-y-auto scrollbar-hide flex flex-col justify-center font-mono text-xs text-left">
                <AnimatePresence mode="wait">
                  {newsSimulationStep === 0 ? (
                    <motion.div
                      key="idle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-gray-550 text-center space-y-1"
                    >
                      <p>💻 SYSTEM READY</p>
                      <p className="text-[10px]">Select macroeconomic trigger to map algorithmic stop-run sequences.</p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="sim"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="space-y-3"
                    >
                      <div className="flex items-center justify-between text-[10px] text-indigo-400 font-bold border-b border-white/5 pb-1">
                        <span>EVENT: {selectedMacroEvent} SEQUENCE</span>
                        <span className="animate-pulse">● ACTIVE INGESTION</span>
                      </div>

                      <div className="space-y-1.5 text-[11px] leading-relaxed">
                        <p className={newsSimulationStep >= 1 ? 'text-blue-400 font-bold' : 'text-gray-600'}>
                          [STEP 1] Market makers accumulate deep passive liquidity above/below major swing points.
                        </p>
                        <p className={newsSimulationStep >= 2 ? 'text-red-400 font-bold' : 'text-gray-600'}>
                          [STEP 2] News release sparks aggressive stop-hunt sweep, taking out retail early longs/shorts.
                        </p>
                        <p className={newsSimulationStep >= 3 ? 'text-purple-400 font-bold' : 'text-gray-600'}>
                          [STEP 3] Price targets premium/discount iFVG and Order Blocks to achieve fair value equilibrium.
                        </p>
                        <p className={newsSimulationStep >= 4 ? 'text-emerald-400 font-bold' : 'text-gray-600'}>
                          [STEP 4] Strong institutional distribution expansion completes the market maker sweep cycle.
                        </p>
                      </div>

                      {newsSimulationStep === 5 && (
                        <div className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20 text-center">
                          ✓ SIMULATION COMPLETE: Algorithmic pricing equilibrium achieved.
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* 4. VIP Sound alerts trigger setting */}
          <div className="lg:col-span-2 glass-panel p-5 border border-white/5 rounded-2xl relative overflow-hidden flex flex-col h-[320px]">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
              <Volume2 size={16} className="text-yellow-400" /> VIP Sound Board & Audio Alert Calibrator
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Fine-tune and test high-fidelity audio signals. Never miss key SMC events on low timeframes.
            </p>

            <div className="space-y-3 flex-1 overflow-y-auto scrollbar-hide">
              <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
                <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Order Block Mitigation</span>
                <button
                  onClick={() => playSMCAlertSound('ob')}
                  className="px-2.5 py-1 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-500 border border-yellow-500/20 rounded text-[11px] font-bold transition-colors"
                >
                  Test Alert
                </button>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
                <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Market CHoCH / BOS</span>
                <button
                  onClick={() => playSMCAlertSound('choch')}
                  className="px-2.5 py-1 bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 border border-blue-500/20 rounded text-[11px] font-bold transition-colors"
                >
                  Test Alert
                </button>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50/50 dark:bg-white/[0.02] border border-white/5">
                <span className="text-xs font-bold text-gray-700 dark:text-gray-300">Liquidity Sweep Hunt</span>
                <button
                  onClick={() => playSMCAlertSound('sweep')}
                  className="px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded text-[11px] font-bold transition-colors"
                >
                  Test Alert
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
