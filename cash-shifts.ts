// actions/cash-shifts.ts
"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import type { CashShift } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import type {
  OpenCashShiftInput,
  CloseCashShiftInput,
  ActionResult,
} from "@/lib/types";

/**
 * Abre un nuevo turno de caja. No permite abrir uno nuevo
 * si ya existe un turno abierto (regla de negocio: un turno a la vez).
 * El nombre del cajero se toma del usuario autenticado, no de un
 * campo libre, para que quede un registro confiable de quién abrió caja.
 */
export async function openCashShift(
  input: OpenCashShiftInput
): Promise<ActionResult<CashShift>> {
  try {
    const user = await requireUser();

    const activeShift = await prisma.cashShift.findFirst({
      where: { status: "OPEN" },
    });

    if (activeShift) {
      return {
        success: false,
        error: "Ya existe un turno de caja abierto. Ciérralo antes de abrir uno nuevo.",
      };
    }

    if (input.openingAmount < 0) {
      return { success: false, error: "El monto inicial no puede ser negativo." };
    }

    const shift = await prisma.cashShift.create({
      data: {
        openedBy: user.name,
        openingAmount: input.openingAmount,
        notes: input.notes,
        status: "OPEN",
      },
    });

    revalidatePath("/pos");
    revalidatePath("/dashboard/caja");

    return { success: true, data: shift };
  } catch (error) {
    console.error("Error abriendo turno de caja:", error);
    return { success: false, error: "Error inesperado al abrir el turno de caja." };
  }
}

/**
 * Cierra un turno de caja: calcula el monto esperado (efectivo inicial +
 * ventas en efectivo del turno) y compara contra el monto contado
 * físicamente para obtener la diferencia (sobrante/faltante).
 */
export async function closeCashShift(
  input: CloseCashShiftInput
): Promise<ActionResult<CashShift>> {
  try {
    const user = await requireUser();

    const shift = await prisma.cashShift.findUnique({
      where: { id: input.cashShiftId },
      include: {
        orders: {
          where: { status: "PAID", paymentMethod: "CASH" },
        },
      },
    });

    if (!shift) {
      return { success: false, error: "El turno de caja no existe." };
    }
    if (shift.status !== "OPEN") {
      return { success: false, error: "Este turno ya fue cerrado." };
    }
    if (input.closingAmount < 0) {
      return { success: false, error: "El monto de cierre no puede ser negativo." };
    }

    // Suma todas las ventas en efectivo del turno
    const totalCashSales = shift.orders.reduce(
      (acc, order) => acc.add(order.total),
      new Prisma.Decimal(0)
    );

    const expectedAmount = shift.openingAmount.add(totalCashSales);
    const closingAmount = new Prisma.Decimal(input.closingAmount);
    const difference = closingAmount.sub(expectedAmount);

    const updatedShift = await prisma.cashShift.update({
      where: { id: input.cashShiftId },
      data: {
        status: "CLOSED",
        closedBy: user.name,
        closingAmount,
        expectedAmount,
        difference,
        notes: input.notes,
        closedAt: new Date(),
      },
    });

    revalidatePath("/pos");
    revalidatePath("/dashboard/caja");

    return { success: true, data: updatedShift };
  } catch (error) {
    console.error("Error cerrando turno de caja:", error);
    return { success: false, error: "Error inesperado al cerrar el turno de caja." };
  }
}

/**
 * Obtiene el turno de caja actualmente abierto (si existe).
 * Útil para que la pantalla POS sepa si puede vender o debe
 * forzar la apertura de turno primero.
 */
export async function getActiveCashShift(): Promise<CashShift | null> {
  return prisma.cashShift.findFirst({
    where: { status: "OPEN" },
    orderBy: { openedAt: "desc" },
  });
}
