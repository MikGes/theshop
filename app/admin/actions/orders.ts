'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requireAdminForAction } from '@/lib/auth';
import { ManualOrderSchema, OrderUpdateSchema } from '@/lib/validators';
import { deductStockForOrderTx, restoreStockForOrderTx } from '@/lib/stock-service';

export type ActionResult<T = undefined> = {
  success: boolean;
  message?: string;
  error?: string;
  warnings?: string[];
  data?: T;
};

export async function updateOrderAction(input: unknown): Promise<ActionResult> {
  const session = await requireAdminForAction();
  const parsed = OrderUpdateSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid order update payload.',
    };
  }

  const data = parsed.data;

  try {
    const warnings: string[] = [];

    await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: data.orderId },
      });

      if (!existing) {
        throw new Error('Order not found.');
      }

      const subtotal = Number(existing.subtotal);
      const totalAmount = Math.max(0, subtotal - data.discountAmount + data.deliveryFee);

      const changes: string[] = [];
      if (existing.status !== data.status) {
        changes.push(`Status: ${existing.status} → ${data.status}`);
      }
      if (existing.paymentStatus !== data.paymentStatus) {
        changes.push(`Payment: ${existing.paymentStatus} → ${data.paymentStatus}`);
      }
      if ((existing.paymentMethod || null) !== (data.paymentMethod || null)) {
        changes.push(`Method: ${existing.paymentMethod || 'None'} → ${data.paymentMethod || 'None'}`);
      }
      if ((existing.paymentReference || '') !== data.paymentReference) {
        changes.push(`Ref: "${data.paymentReference || 'cleared'}"`);
      }
      if (Number(existing.discountAmount) !== data.discountAmount) {
        changes.push(`Discount: ${data.discountAmount.toFixed(2)}`);
      }
      if (Number(existing.deliveryFee) !== data.deliveryFee) {
        changes.push(`Delivery Fee: ${data.deliveryFee.toFixed(2)}`);
      }
      if ((existing.adminNotes || '') !== data.adminNotes) {
        changes.push('Admin notes updated');
      }

      const paidAt =
        data.paymentStatus === 'PAID'
          ? existing.paidAt ?? new Date()
          : data.paymentStatus === 'UNPAID' || data.paymentStatus === 'PENDING_VERIFICATION'
            ? null
            : existing.paidAt;

      await tx.order.update({
        where: { id: existing.id },
        data: {
          status: data.status,
          paymentStatus: data.paymentStatus,
          paymentMethod: data.paymentMethod ?? null,
          paymentReference: data.paymentReference || null,
          discountAmount: data.discountAmount,
          deliveryFee: data.deliveryFee,
          totalAmount,
          paidAt,
          adminNotes: data.adminNotes || null,
        },
      });

      if (changes.length > 0) {
        await tx.orderActivityLog.create({
          data: {
            orderId: existing.id,
            adminUserId: session.user.id,
            action: 'ORDER_UPDATED',
            details: changes.join(' · '),
          },
        });
      }

      if (data.autoManageStock) {
        const shouldDeduct =
          !existing.stockDeducted &&
          data.status !== 'CANCELLED' &&
          (data.paymentStatus === 'PAID' ||
            ['CONFIRMED', 'PROCESSING', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(
              data.status
            ));

        const shouldRestore =
          existing.stockDeducted &&
          (data.status === 'CANCELLED' || data.paymentStatus === 'REFUNDED');

        if (shouldDeduct) {
          const result = await deductStockForOrderTx(tx, existing.id, session.user.id);
          warnings.push(...result.warnings);
        } else if (shouldRestore) {
          const result = await restoreStockForOrderTx(
            tx,
            existing.id,
            session.user.id,
            data.status === 'CANCELLED' ? 'Order cancelled' : 'Payment refunded'
          );
          warnings.push(...result.warnings);
        }
      }
    });

    revalidatePath('/admin');
    revalidatePath('/admin/orders');
    revalidatePath(`/admin/orders/${data.orderId}`);
    revalidatePath('/admin/inventory');

    return {
      success: true,
      message: 'Order updated successfully.',
      warnings: warnings.length ? warnings : undefined,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update order.',
    };
  }
}

export async function toggleOrderStockAction(
  orderId: string,
  direction: 'deduct' | 'restore'
): Promise<ActionResult> {
  const session = await requireAdminForAction();

  try {
    const result = await prisma.$transaction(async (tx) => {
      if (direction === 'deduct') {
        return deductStockForOrderTx(tx, orderId, session.user.id);
      }
      return restoreStockForOrderTx(tx, orderId, session.user.id, 'Manual admin stock restore');
    });

    revalidatePath('/admin');
    revalidatePath('/admin/orders');
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath('/admin/inventory');

    return {
      success: true,
      message: result.changed
        ? direction === 'deduct'
          ? `Stock deducted for ${result.affectedItems} item(s).`
          : `Stock restored for ${result.affectedItems} item(s).`
        : 'No change needed — stock was already in that state.',
      warnings: result.warnings.length ? result.warnings : undefined,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Stock operation failed.',
    };
  }
}

export async function createManualOrderAction(
  input: unknown
): Promise<ActionResult<{ orderId: string; orderCode: string }>> {
  const session = await requireAdminForAction();
  const parsed = ManualOrderSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'Invalid manual order data.',
    };
  }

  const data = parsed.data;

  try {
    const orderNumber = crypto.randomInt(100000, 999999).toString();
    const orderCode = `TS-${orderNumber}`;
    const subtotal = data.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const totalAmount = Math.max(0, subtotal - data.discountAmount + data.deliveryFee);

    const warnings: string[] = [];

    const createdOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          orderCode,
          source: data.source,
          customerName: data.customerName,
          customerPhone: data.customerPhone,
          freeDeliveryLocation: data.freeDeliveryLocation || null,
          deliveryAddress: data.deliveryAddress,
          customerNotes: data.customerNotes || null,
          telegramUser: data.telegramUser || null,
          currency: 'BIRR',
          subtotal,
          discountAmount: data.discountAmount,
          deliveryFee: data.deliveryFee,
          totalAmount,
          status: data.status,
          paymentStatus: data.paymentStatus,
          paymentMethod: data.paymentMethod ?? null,
          paymentReference: data.paymentReference || null,
          paidAt: data.paymentStatus === 'PAID' ? new Date() : null,
          stockDeducted: false,
          adminNotes: data.adminNotes || null,
          items: {
            create: data.items.map((item) => ({
              productId: item.productId || null,
              productSlug: item.productSlug || null,
              productName: item.productName,
              brand: item.brand || null,
              imageUrl: item.imageUrl || null,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              lineTotal: item.unitPrice * item.quantity,
            })),
          },
          activityLogs: {
            create: {
              adminUserId: session.user.id,
              action: 'ORDER_CREATED',
              details: `Manual order recorded via Admin Panel (${data.source}).`,
            },
          },
        },
      });

      if (data.deductStockNow && data.status !== 'CANCELLED') {
        const stockRes = await deductStockForOrderTx(tx, order.id, session.user.id);
        warnings.push(...stockRes.warnings);
      }

      return order;
    });

    revalidatePath('/admin');
    revalidatePath('/admin/orders');
    revalidatePath('/admin/inventory');

    return {
      success: true,
      message: `Order ${createdOrder.orderCode} created.`,
      warnings: warnings.length ? warnings : undefined,
      data: { orderId: createdOrder.id, orderCode: createdOrder.orderCode },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create order.',
    };
  }
}

export async function deleteOrderAction(orderId: string): Promise<ActionResult> {
  const session = await requireAdminForAction();

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id: orderId } });
      if (!existing) throw new Error('Order not found.');

      if (existing.stockDeducted) {
        await restoreStockForOrderTx(
          tx,
          orderId,
          session.user.id,
          'Order deleted — stock restored'
        );
      }

      await tx.order.delete({ where: { id: orderId } });
    });

    revalidatePath('/admin');
    revalidatePath('/admin/orders');
    revalidatePath('/admin/inventory');

    return { success: true, message: 'Order deleted.' };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete order.',
    };
  }
}
