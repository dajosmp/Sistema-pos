// actions/orders.ts
"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import type { CreateOrderInput, ActionResult } from "@/lib/types";
import type { Order, OrderItem } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";

type OrderWithItems = Order & { items: OrderItem[] };

/**
 * Crea una orden completa: valida productos, calcula totales,
 * descuenta stock (si aplica) y marca la orden como PAID.
 * Todo ocurre en una transacción para garantizar consistencia.
 */
export async function createOrder(
  input: CreateOrderInput
): Promise<ActionResult<OrderWithItems>> {
  try {
    await requireUser();

    // --- Validaciones básicas ---
    if (!input.items || input.items.length === 0) {
      return { success: false, error: "La orden debe tener al menos un producto." };
    }

    if (input.paymentMethod === "CASH") {
      if (input.cashReceived === undefined || input.cashReceived <= 0) {
        return {
          success: false,
          error: "Debes indicar el monto en efectivo recibido.",
        };
      }
    }

    // Verifica que el turno de caja exista y esté abierto
    const shift = await prisma.cashShift.findUnique({
      where: { id: input.cashShiftId },
    });

    if (!shift) {
      return { success: false, error: "El turno de caja no existe." };
    }
    if (shift.status !== "OPEN") {
      return { success: false, error: "El turno de caja ya está cerrado." };
    }

    // --- Transacción: valida stock, calcula totales y crea la orden ---
    const result = await prisma.$transaction(async (tx) => {
      const productIds = input.items.map((i) => i.productId);

      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
      });

      if (products.length !== productIds.length) {
        throw new Error("Uno o más productos no existen o fueron eliminados.");
      }

      let subtotal = new Prisma.Decimal(0);
      const itemsData: {
        productId: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
        subtotal: Prisma.Decimal;
        notes?: string;
      }[] = [];

      for (const cartItem of input.items) {
        const product = products.find((p) => p.id === cartItem.productId)!;

        if (!product.isActive) {
          throw new Error(`El producto "${product.name}" ya no está disponible.`);
        }

        if (product.stock !== null && product.stock < cartItem.quantity) {
          throw new Error(
            `Stock insuficiente para "${product.name}". Disponible: ${product.stock}`
          );
        }

        const lineSubtotal = product.price.mul(cartItem.quantity);
        subtotal = subtotal.add(lineSubtotal);

        itemsData.push({
          productId: product.id,
          quantity: cartItem.quantity,
          unitPrice: product.price,
          subtotal: lineSubtotal,
          notes: cartItem.notes,
        });
      }

      const taxRate = input.taxRate ?? 0;
      const tax = subtotal.mul(taxRate);
      const total = subtotal.add(tax);

      let changeGiven: Prisma.Decimal | undefined;
      if (input.paymentMethod === "CASH" && input.cashReceived !== undefined) {
        const received = new Prisma.Decimal(input.cashReceived);
        if (received.lessThan(total)) {
          throw new Error("El monto recibido es menor al total de la orden.");
        }
        changeGiven = received.sub(total);
      }

      // Crea la orden con sus items anidados
      const order = await tx.order.create({
        data: {
          status: "PAID",
          tableNumber: input.tableNumber,
          tableId: input.tableId,
          customerName: input.customerName,
          subtotal,
          tax,
          total,
          paymentMethod: input.paymentMethod,
          cashReceived: input.cashReceived,
          changeGiven,
          cashShiftId: input.cashShiftId,
          paidAt: new Date(),
          items: {
            create: itemsData,
          },
        },
        include: { items: true },
      });

      // Descuenta stock de los productos que lo controlan
      for (const item of itemsData) {
        const product = products.find((p) => p.id === item.productId)!;
        if (product.stock !== null) {
          await tx.product.update({
            where: { id: product.id },
            data: { stock: { decrement: item.quantity } },
          });
        }
      }

      return order;
    });

    revalidatePath("/pos");
    revalidatePath("/dashboard");

    return { success: true, data: result };
  } catch (error) {
    console.error("Error creando la orden:", error);
    const message =
      error instanceof Error ? error.message : "Error inesperado al crear la orden.";
    return { success: false, error: message };
  }
}

/**
 * Cancela una orden (por ejemplo, si el cliente se retracta antes de pagar).
 * Restaura el stock de los productos involucrados.
 */
export async function cancelOrder(orderId: string): Promise<ActionResult<Order>> {
  try {
    const order = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!existing) throw new Error("La orden no existe.");
      if (existing.status === "CANCELLED") {
        throw new Error("La orden ya estaba cancelada.");
      }

      // Restaura stock
      for (const item of existing.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (product && product.stock !== null) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      return tx.order.update({
        where: { id: orderId },
        data: { status: "CANCELLED" },
      });
    });

    revalidatePath("/pos");
    revalidatePath("/dashboard");

    return { success: true, data: order };
  } catch (error) {
    console.error("Error cancelando la orden:", error);
    const message = error instanceof Error ? error.message : "Error inesperado.";
    return { success: false, error: message };
  }
}
