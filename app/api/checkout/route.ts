import { NextResponse } from 'next/server';
import crypto from 'crypto';

type CheckoutItem = {
  name: string;
  quantity: number;
  price: number;
  currency?: string;
  lineTotal?: number;
};

function escapeHtml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const {
      source,
      items,
      currency,
      customerInfo,
    } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        {
          error: 'No items were provided.',
        },
        {
          status: 400,
        }
      );
    }

    // Generate a simple, unique 6-digit order number
    const orderNumber = crypto.randomInt(100000, 999999).toString();

    const safeItems = items as CheckoutItem[];

    /*
     * Calculate each line total on the server.
     * We do NOT blindly trust the browser's lineTotal.
     */
    const calculatedItems = safeItems.map((item) => {
      const price = Number(item.price) || 0;
      const quantity = Number(item.quantity) || 0;
      const lineTotal = price * quantity;

      return {
        ...item,
        price,
        quantity,
        lineTotal,
      };
    });

    /*
     * Calculate the total on the server.
     */
    const calculatedTotal = calculatedItems.reduce(
      (sum, item) => sum + item.lineTotal,
      0
    );

    const itemsListHtml = calculatedItems
      .map(
        (item) =>
          `• <b>${escapeHtml(item.name)}</b> (x${item.quantity}) - ${item.lineTotal.toLocaleString(
            'en-ET',
            {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }
          )} ETB`
      )
      .join('\n');

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const adminChatId =
      process.env.TELEGRAM_ADMIN_CHAT_ID ||
      process.env.TELEGRAM_CHANNEL_ID ||
      process.env.TELEGRAM_CHAT_ID;

    const deliverySite = customerInfo?.freeDeliveryLocation
      ? customerInfo.freeDeliveryLocation
      : 'Not Selected / Custom Address';

    const orderHtmlMessage =
      `🛍️ <b>NEW ORDER RECEIVED: #${orderNumber}</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `🆔 <b>Order Number:</b> <code>#${orderNumber}</code>\n` +
      `🌐 <b>Source:</b> ${escapeHtml(source || 'Website')}\n` +
      `👤 <b>Customer:</b> ${escapeHtml(customerInfo?.name || 'N/A')}\n` +
      `📞 <b>Phone:</b> ${escapeHtml(customerInfo?.phone || 'N/A')}\n` +
      `🚚 <b>Free Delivery Site:</b> ${escapeHtml(deliverySite)}\n` +
      `📍 <b>Delivery Destination:</b> ${escapeHtml(customerInfo?.address || 'N/A')}\n` +
      (customerInfo?.notes ? `📝 <b>Notes:</b> ${escapeHtml(customerInfo.notes)}\n` : '') +
      `💬 <b>Telegram:</b> ${escapeHtml(customerInfo?.telegramUser || 'N/A')}\n\n` +
      `🛒 <b>Items Ordered:</b>\n` +
      `${itemsListHtml}\n\n` +
      `💰 <b>Total Amount:</b> <b>${calculatedTotal.toLocaleString('en-ET', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} ETB</b>\n` +
      `💳 <b>Payment Status:</b> Pending Telebirr/CBE receipt with note #${orderNumber}\n` +
      `⏰ <b>Order Time:</b> ${new Date().toLocaleString('en-ET', {
        timeZone: 'Africa/Addis_Ababa',
      })}`;

    let telegramSent = false;

    if (botToken && adminChatId) {
      try {
        const telegramResponse = await fetch(
          `https://api.telegram.org/bot${botToken}/sendMessage`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              chat_id: adminChatId,
              text: orderHtmlMessage,
              parse_mode: 'HTML',
            }),
          }
        );

        if (telegramResponse.ok) {
          telegramSent = true;
          console.log(`[Checkout] Successfully sent Telegram notification for order #${orderNumber}`);
        } else {
          const telegramError = await telegramResponse.text();
          console.error('[Checkout] Telegram API Error:', telegramError);
        }
      } catch (tgErr) {
        console.error('[Checkout] Failed to notify Telegram bot:', tgErr);
      }
    } else {
      console.warn(
        '[Checkout] Telegram bot credentials missing. Set TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID in .env.local.'
      );
    }

    return NextResponse.json({
      success: true,
      orderNumber,
      orderId: `TS-${orderNumber}`,
      telegramSent,
      message: 'Order submitted successfully',
      totalAmount: calculatedTotal,
      currency: currency || 'ETB',
    });
  } catch (error) {
    console.error('Checkout error:', error);

    return NextResponse.json(
      {
        error: 'Internal Server Error',
      },
      {
        status: 500,
      }
    );
  }
}