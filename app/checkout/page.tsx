'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  CheckCircle2,
  Copy,
  Check,
  MapPin,
  Truck,
  Send,
  ShieldCheck,
  Smartphone,
  Building2,
  Image as ImageIcon,
  Info,
  Lock,
  ArrowRight,
  ShoppingBag,
} from 'lucide-react';
import { useCart } from '@/app/context/CartContext';

const formatBirr = (amount: number) =>
  `${amount.toLocaleString('en-ET', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ETB`;

// Alphabetically sorted free delivery locations
const FREE_DELIVERY_SITES = [
  '22',
  'AYAT',
  'BALDERAS',
  'BOLE',
  'BOLE ATLAS',
  'BOLE BULBULA',
  'CIVIL SERVICE',
  'CMC',
  'CMC MERI',
  'CMC MICHAEL',
  'EGZIABHAIR-AB',
  'FIGA',
  'GERJI',
  'GERJI MEBRAT HAIL',
  'GORO',
  'GURD SHOLLA',
  'IMPERIAL BOLE MEDHANIALEM',
  'JACKROSS',
  'KAZANCHIS',
  'KAZANCHIS SIGNAL',
  'KEBENA',
  'LAM BERET',
  'LEM HOTEL',
  'MEGENAGNA',
  'SHOLLA',
  'ST. UREAL',
  'SUMMIT',
  'WOSEN',
  'YERER',
];

const TELEGRAM_CHANNEL_URL = 'https://t.me/+w1GrKgiW2B4zMDY8';
const TELEGRAM_SUPPORT_USERNAME = '@theshop.et';

export default function CheckoutPage() {
  const { cart, removeFromCart, clearCart, subtotal } = useCart();

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [orderNumber, setOrderNumber] = useState<string>('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Keep the final order total after the cart is cleared.
  const [submittedTotal, setSubmittedTotal] = useState(0);
  const [submittedCartItems, setSubmittedCartItems] = useState<typeof cart>([]);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    freeDeliveryLocation: '',
    address: '',
    notes: '',
  });

  const isFreeDeliverySelected =
    Boolean(formData.freeDeliveryLocation) &&
    formData.freeDeliveryLocation !== 'Other / Outside Free Delivery Sites';

  const handleCopy = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => {
      setCopiedField(null);
    }, 2000);
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (cart.length === 0) {
      alert('Your cart is empty.');
      return;
    }

    if (!isFreeDeliverySelected && !formData.address.trim()) {
      alert('Please provide your delivery address or select a free delivery site.');
      return;
    }

    setLoading(true);

    const orderTotal = subtotal;
    setSubmittedTotal(orderTotal);
    setSubmittedCartItems([...cart]);

    // Detect Telegram Mini App context
    let telegramUser = 'N/A';
    if (
      typeof window !== 'undefined' &&
      (window as any).Telegram?.WebApp
    ) {
      const user = (window as any).Telegram.WebApp.initDataUnsafe?.user;
      if (user) {
        telegramUser = `@${user.username || user.first_name}`;
      }
    }

    // Format items
    const formattedItems = cart.map((item) => ({
      productId: item.product.id,
      productSlug: item.product.slug,
      name: item.product.name,
      brand: item.product.brand,
      imageUrl:
        item.product.images.find((img) => img.isPrimary)?.url ||
        item.product.images[0]?.url ||
        undefined,
      quantity: item.quantity,
      price: item.product.price,
      currency: 'ETB',
      lineTotal: item.product.price * item.quantity,
    }));

    const finalAddress = isFreeDeliverySelected
      ? `Free Delivery Site: ${formData.freeDeliveryLocation}${formData.address ? ` (Details: ${formData.address})` : ''}`
      : formData.address;

    const payload = {
      source: telegramUser !== 'N/A' ? 'Telegram Mini App' : 'Website',
      items: formattedItems,
      totalAmount: orderTotal,
      currency: 'ETB',
      customerInfo: {
        name: formData.fullName,
        phone: formData.phone,
        freeDeliveryLocation: formData.freeDeliveryLocation || 'None / Custom Address',
        address: finalAddress,
        notes: formData.notes,
        telegramUser,
      },
    };

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (res.ok && result.success) {
        setOrderNumber(result.orderNumber || 'TS-' + Math.floor(100000 + Math.random() * 900000));
        setSubmitted(true);
        clearCart();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        alert(
          result?.error ||
            'Could not submit order. Please verify your details.'
        );
      }
    } catch (err) {
      console.error('Checkout error:', err);
      alert('An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  /*
   * SUCCESS & PAYMENT INSTRUCTION SCREEN
   */
  if (submitted) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Order Confirmed Banner */}
        <div className="overflow-hidden rounded-2xl border border-green-200 bg-white shadow-sm">
          <div className="bg-emerald-600 px-6 py-8 text-center text-white sm:px-12">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
              <CheckCircle2 className="h-10 w-10 text-white" />
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Order Placed Successfully!
            </h1>
            <p className="mt-2 text-sm text-emerald-100 sm:text-base">
              Thank you, <span className="font-semibold text-white">{formData.fullName}</span>. Your order has been registered.
            </p>

            {/* Generated Order Number Highlight */}
            <div className="mx-auto mt-6 inline-flex max-w-md flex-col items-center rounded-xl bg-white p-4 text-gray-900 shadow-md sm:flex-row sm:justify-between sm:gap-6">
              <div className="text-center sm:text-left">
                <span className="block text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Your Order Number
                </span>
                <span className="font-mono text-2xl font-black tracking-wider text-indigo-600 sm:text-3xl">
                  #{orderNumber}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(orderNumber, 'order-num')}
                className="mt-2 flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition sm:mt-0"
              >
                {copiedField === 'order-num' ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Order #
                  </>
                )}
              </button>
            </div>
            <p className="mt-3 text-xs text-emerald-100">
              ⚠️ Please include this Order Number <strong className="text-white">#{orderNumber}</strong> in the note/remark of your payment.
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-8">
            {/* Step 1: Payment Methods */}
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  1
                </span>
                <h2 className="text-lg font-bold text-gray-900">
                  Choose Payment Method & Pay Total Amount
                </h2>
              </div>
              <p className="text-sm text-gray-600 mb-6 ml-8">
                Transfer the exact order total of{' '}
                <strong className="text-gray-900 font-bold">
                  {formatBirr(submittedTotal)}
                </strong>{' '}
                using Telebirr or CBE. Be sure to put <span className="font-mono font-bold text-indigo-600">#{orderNumber}</span> in the note/remark.
              </p>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 ml-0 sm:ml-8">
                {/* Telebirr Card */}
                <div className="flex flex-col justify-between rounded-xl border-2 border-emerald-500/40 bg-emerald-50/30 p-5 shadow-sm">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                        <Smartphone className="h-3.5 w-3.5" />
                        Telebirr
                      </span>
                      <span className="text-xs font-bold text-emerald-700">
                        {formatBirr(submittedTotal)}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2">
                      <div className="rounded-lg bg-white p-3 border border-emerald-100">
                        <span className="block text-[11px] font-medium text-gray-500">
                          Telebirr Phone / Account
                        </span>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="font-mono text-lg font-bold text-gray-900">
                            0954701111
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('0954701111', 'telebirr-no')}
                            className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                            title="Copy Telebirr Number"
                          >
                            {copiedField === 'telebirr-no' ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="rounded-lg bg-white p-3 border border-emerald-100">
                        <span className="block text-[11px] font-medium text-gray-500">
                          Account Name
                        </span>
                        <span className="font-semibold text-gray-900 text-sm">
                          Tsedeniya
                        </span>
                      </div>

                      <div className="rounded-lg bg-amber-50 p-3 border border-amber-200">
                        <span className="block text-[11px] font-bold text-amber-900 uppercase">
                          Telebirr Remark / Note (Required)
                        </span>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="font-mono text-sm font-black text-amber-800">
                            {orderNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(orderNumber, 'note-tb')}
                            className="text-[11px] font-semibold text-amber-800 hover:underline"
                          >
                            {copiedField === 'note-tb' ? 'Copied!' : 'Copy Note'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Placeholder for Telebirr Note Image Guide */}
                    <div className="mt-4 rounded-xl border-2 border-dashed border-emerald-300 bg-white p-4 text-center">
                      <div className="flex flex-col items-center justify-center py-3">
                        <div className="rounded-full bg-emerald-100 p-2 text-emerald-600">
                          <ImageIcon className="h-6 w-6" />
                        </div>
                        <p className="mt-2 text-xs font-bold text-gray-800">
                          Telebirr Payment Note Guide
                        </p>
                        <p className="text-[11px] text-gray-500 max-w-[200px] mt-0.5">
                          Write <span className="font-mono font-bold text-indigo-600">{orderNumber}</span> in the remark box when transferring.
                        </p>
                        <span className="mt-2 inline-block rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                         <Image
                          src="/telebirr.jpg"
                          alt="Telebirr Remark Guide"
                          width={200}
                          height={120}
                          className="rounded"
                        />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CBE Card */}
                <div className="flex flex-col justify-between rounded-xl border-2 border-indigo-500/40 bg-indigo-50/30 p-5 shadow-sm">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800">
                        <Building2 className="h-3.5 w-3.5" />
                        Commercial Bank of Ethiopia (CBE)
                      </span>
                      <span className="text-xs font-bold text-indigo-700">
                        {formatBirr(submittedTotal)}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2">
                      <div className="rounded-lg bg-white p-3 border border-indigo-100">
                        <span className="block text-[11px] font-medium text-gray-500">
                          CBE Account Number
                        </span>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="font-mono text-base sm:text-lg font-bold text-gray-900">
                            1000360065689
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy('1000360065689', 'cbe-no')}
                            className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                            title="Copy CBE Account Number"
                          >
                            {copiedField === 'cbe-no' ? (
                              <Check className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="rounded-lg bg-white p-3 border border-indigo-100">
                        <span className="block text-[11px] font-medium text-gray-500">
                          Account Name
                        </span>
                        <span className="font-semibold text-gray-900 text-sm">
                          Tsedeniya Tadesse Russi
                        </span>
                      </div>

                      <div className="rounded-lg bg-amber-50 p-3 border border-amber-200">
                        <span className="block text-[11px] font-bold text-amber-900 uppercase">
                          CBE Reason / Remark (Required)
                        </span>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="font-mono text-sm font-black text-amber-800">
                            {orderNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(orderNumber, 'note-cbe')}
                            className="text-[11px] font-semibold text-amber-800 hover:underline"
                          >
                            {copiedField === 'note-cbe' ? 'Copied!' : 'Copy Note'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Placeholder for CBE Note Image Guide */}
                    <div className="mt-4 rounded-xl border-2 border-dashed border-indigo-300 bg-white p-4 text-center">
                      <div className="flex flex-col items-center justify-center py-3">
                        <div className="rounded-full bg-indigo-100 p-2 text-indigo-600">
                          <ImageIcon className="h-6 w-6" />
                        </div>
                        <p className="mt-2 text-xs font-bold text-gray-800">
                          CBE Payment Reason Guide
                        </p>
                        <p className="text-[11px] text-gray-500 max-w-[200px] mt-0.5">
                          Write <span className="font-mono font-bold text-indigo-600">{orderNumber}</span> in the reason/remark box when transferring.
                        </p>
                        <span className="mt-2 inline-block rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                         <Image
                          src="/cbe.jpg"
                          alt="Telebirr Remark Guide"
                          width={200}
                          height={120}
                          className="rounded"
                        />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Send Receipt on Telegram */}
            <div className="rounded-2xl border-2 border-sky-400 bg-gradient-to-br from-sky-50 to-blue-50 p-6 sm:p-8">
              <div className="flex items-start gap-4">
                <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-md">
                  <Send className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">
                      2
                    </span>
                    <h2 className="text-lg font-bold text-gray-900">
                      Send Your Payment Screenshot / Receipt on Telegram
                    </h2>
                  </div>
                  <p className="mt-2 text-sm text-gray-700 leading-relaxed">
                    Once your transfer is complete, please take a screenshot of the payment receipt (make sure the transaction ID and Order Number <strong className="font-mono text-sky-900">#{orderNumber}</strong> are visible) and send it directly to our official Telegram channel / support team.
                  </p>

                  <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <a
                      href="https://t.me/mesitsedi"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3.5 text-sm font-bold text-white shadow-md hover:bg-sky-500 transition focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2"
                    >
                      <Send className="h-4 w-4" />
                      Send Receipt on Telegram
                      <ArrowRight className="h-4 w-4" />
                    </a>
                    <div className="flex items-center justify-center rounded-xl bg-white px-4 py-2 border border-sky-200 text-xs text-gray-600">
                      Telegram Channel / Support:{' '}
                      <strong className="ml-1 text-gray-900 font-bold">
                        @mesitsedi
                      </strong>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 text-xs text-gray-500">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>
                      Our team will verify your receipt with Order <strong className="text-gray-700">#{orderNumber}</strong> and dispatch your items immediately.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Order Summary & Customer Details */}
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-5 text-sm">
              <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-indigo-600" />
                Order & Delivery Summary
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-gray-500">Customer Name:</span>
                  <p className="font-semibold text-gray-900">{formData.fullName}</p>
                </div>
                <div>
                  <span className="text-gray-500">Phone Number:</span>
                  <p className="font-semibold text-gray-900">{formData.phone}</p>
                </div>
                <div>
                  <span className="text-gray-500">Delivery Destination:</span>
                  <p className="font-semibold text-emerald-700">
                    {isFreeDeliverySelected
                      ? `Free Delivery Site: ${formData.freeDeliveryLocation}`
                      : formData.address || 'Standard Delivery'}
                  </p>
                </div>
                {formData.notes && (
                  <div className="sm:col-span-2">
                    <span className="text-gray-500">Delivery Notes:</span>
                    <p className="font-medium text-gray-700">{formData.notes}</p>
                  </div>
                )}
              </div>

              {submittedCartItems.length > 0 && (
                <div className="mt-4 border-t border-gray-200 pt-3">
                  <span className="text-xs font-semibold text-gray-600 block mb-2">
                    Items ({submittedCartItems.reduce((sum, i) => sum + i.quantity, 0)}):
                  </span>
                  <ul className="space-y-1.5 text-xs text-gray-700">
                    {submittedCartItems.map((item) => (
                      <li key={item.product.id} className="flex justify-between">
                        <span>
                          {item.product.name} × {item.quantity}
                        </span>
                        <span className="font-semibold">
                          {formatBirr(item.product.price * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="text-center pt-2">
              <Link
                href="/search"
                className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-500"
              >
                ← Return to Catalog & Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  /*
   * EMPTY CART SCREEN
   */
  if (cart.length === 0) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 text-gray-400">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">
          Your Cart is Empty
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          Add authentic products from our catalog to place an order.
        </p>
        <Link
          href="/search"
          className="mt-6 inline-block rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition"
        >
          Browse Catalog
        </Link>
      </main>
    );
  }

  /*
   * MAIN CHECKOUT FORM
   */
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-gray-900 sm:text-3xl">
          Guest Checkout
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Please provide your contact and delivery destination details below.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        {/* LEFT COLUMN: DELIVERY INFORMATION */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4 border-b border-gray-100 pb-3">
              <MapPin className="h-5 w-5 text-indigo-600" />
              <h2 className="text-lg font-bold text-gray-900">
                Delivery Information
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {/* Full Name */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="fullName"
                  required
                  value={formData.fullName}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder="e.g. Abebe Bikila"
                />
              </div>

              {/* Phone Number */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Phone Number (For Delivery) *
                </label>
                <input
                  type="tel"
                  name="phone"
                  required
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder="+251 9..."
                />
              </div>

              {/* Free Delivery Sites Dropdown */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                    Free Delivery Site
                  </label>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    <Truck className="h-3 w-3" />
                    Free Delivery Available
                  </span>
                </div>

                <select
                  name="freeDeliveryLocation"
                  value={formData.freeDeliveryLocation}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-3.5 py-2.5 text-sm font-medium text-gray-900 shadow-sm focus:outline-none focus:ring-1 ${
                    isFreeDeliverySelected
                      ? 'border-emerald-500 bg-emerald-50/30 focus:border-emerald-600 focus:ring-emerald-600'
                      : 'border-gray-300 bg-white focus:border-indigo-500 focus:ring-indigo-500'
                  }`}
                >
                  <option value="">
                    -- Select Free Delivery Site (Optional) --
                  </option>
                  {FREE_DELIVERY_SITES.map((site) => (
                    <option key={site} value={site}>
                      {site} (Free Delivery)
                    </option>
                  ))}
                  <option value="Other / Outside Free Delivery Sites">
                    Other / Outside Free Delivery Sites
                  </option>
                </select>

                {isFreeDeliverySelected ? (
                  <div className="mt-2.5 rounded-lg bg-emerald-50 p-3 border border-emerald-200 flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      <strong>Free Delivery Selected ({formData.freeDeliveryLocation})</strong>: No delivery address required. You can add any pickup notes below.
                    </p>
                  </div>
                ) : (
                  <div className="mt-2.5 rounded-lg bg-indigo-50/70 p-2.5 border border-indigo-100 flex items-start gap-2">
                    <Info className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-indigo-900 leading-relaxed">
                      Select one of the 29 Free Delivery sites above for free pickup/delivery. If your area is not listed, please enter your delivery destination in the address field below.
                    </p>
                  </div>
                )}
              </div>

              {/* Address (for delivery) - Only required & shown if Free Delivery Site is NOT selected */}
              {!isFreeDeliverySelected && (
                <div className="sm:col-span-2 transition-all">
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                    Address (for delivery) *
                  </label>
                  <input
                    type="text"
                    name="address"
                    required={!isFreeDeliverySelected}
                    value={formData.address}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="e.g. Specific building, street, house number, or nearby landmark"
                  />
                  <p className="mt-1 text-[11px] text-gray-500">
                    Please provide your delivery destination address or landmark for our courier.
                  </p>
                </div>
              )}

              {/* Special Delivery Notes - Common in both cases */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1">
                  Delivery Notes / Instructions <span className="font-normal text-gray-500">(Optional)</span>
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  value={formData.notes}
                  onChange={handleChange}
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder="e.g. Call before arrival, specific landmark near delivery spot, preferred time..."
                />
                <p className="mt-1 text-[11px] text-gray-400">
                  Applicable whether using a Free Delivery site or custom address.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: ORDER SUMMARY & SUBMIT */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-bold text-gray-900 flex items-center justify-between">
              <span>Order Summary</span>
              <span className="text-xs font-normal text-gray-500">
                {cart.reduce((a, b) => a + b.quantity, 0)} items
              </span>
            </h2>

            {/* Items List */}
            <div className="mb-4 max-h-64 divide-y divide-gray-100 overflow-y-auto pr-1">
              {cart.map((item) => {
                const lineTotal = item.product.price * item.quantity;
                return (
                  <div
                    key={item.product.id}
                    className="flex items-center justify-between py-3"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100 border border-gray-200">
                        <Image
                          src={
                            item.product.images[0]?.url ||
                            '/placeholder.jpg'
                          }
                          alt={item.product.name}
                          fill
                          className="object-cover"
                        />
                      </div>

                      <div>
                        <p className="line-clamp-1 text-xs font-semibold text-gray-900 max-w-[180px]">
                          {item.product.name}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {item.quantity} × {formatBirr(item.product.price)}
                        </p>
                        <p className="text-xs font-bold text-indigo-600">
                          = {formatBirr(lineTotal)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id)}
                      className="text-xs font-medium text-red-500 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Pricing calculations */}
            <div className="space-y-2.5 border-t border-gray-100 pt-4 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-semibold text-gray-900">
                  {formatBirr(subtotal)}
                </span>
              </div>

              <div className="flex justify-between text-gray-600 items-center">
                <span>Delivery Fee</span>
                <span className="inline-flex items-center rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                  FREE
                </span>
              </div>
            </div>

            {/* Total Amount */}
            <div className="my-4 flex justify-between border-t border-gray-100 pt-4 text-base font-bold text-gray-900">
              <span>Total Amount</span>
              <span className="text-indigo-600">{formatBirr(subtotal)}</span>
            </div>

            {/* Complete Order CTA */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-center text-sm font-bold text-white shadow-md hover:bg-indigo-500 focus:outline-none transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Generating Order...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Complete Guest Order
                </>
              )}
            </button>

            <p className="mt-3 text-center text-[11px] text-gray-400">
              Payment details (Telebirr & CBE) and unique Order ID will be displayed right after completing your order.
            </p>
          </div>
        </div>
      </form>
    </main>
  );
}