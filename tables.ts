// actions/tables.ts
"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";
import type { RestaurantTable } from "@prisma/client";

export interface CreateTableInput {
  number: number;
  name?: string;
  capacity?: number;
}

export async function createTable(input: CreateTableInput): Promise<ActionResult<RestaurantTable>> {
  try {
    await requireAdmin();

    if (!input.number || input.number <= 0) {
      return { success: false, error: "El número de mesa debe ser mayor a 0." };
    }

    const existing = await prisma.restaurantTable.findUnique({ where: { number: input.number } });
    if (existing) {
      return { success: false, error: `Ya existe una mesa con el número ${input.number}.` };
    }

    const table = await prisma.restaurantTable.create({
      data: {
        number: input.number,
        name: input.name?.trim() || null,
        capacity: input.capacity ?? null,
      },
    });

    revalidatePath("/dashboard/mesas");
    revalidatePath("/pos");
    return { success: true, data: table };
  } catch (error) {
    console.error("Error creando mesa:", error);
    return { success: false, error: "Error inesperado al crear la mesa." };
  }
}

export async function deleteTable(id: string): Promise<ActionResult<{ deleted: boolean }>> {
  try {
    await requireAdmin();
    await prisma.restaurantTable.delete({ where: { id } });
    revalidatePath("/dashboard/mesas");
    revalidatePath("/pos");
    return { success: true, data: { deleted: true } };
  } catch (error) {
    console.error("Error eliminando mesa:", error);
    return {
      success: false,
      error: "No se pudo eliminar. Puede que tenga órdenes asociadas en su historial.",
    };
  }
}

/**
 * Libera una mesa (la marca como disponible de nuevo). Se usa desde
 * el POS cuando los clientes ya se fueron y la mesa quedó limpia.
 */
export async function releaseTable(id: string): Promise<ActionResult<RestaurantTable>> {
  try {
    await requireUser();
    const table = await prisma.restaurantTable.update({
      where: { id },
      data: { status: "AVAILABLE" },
    });
    revalidatePath("/pos");
    revalidatePath("/dashboard/mesas");
    return { success: true, data: table };
  } catch (error) {
    console.error("Error liberando mesa:", error);
    return { success: false, error: "Error inesperado al liberar la mesa." };
  }
}

export async function setTableStatus(
  id: string,
  status: "AVAILABLE" | "OCCUPIED" | "RESERVED"
): Promise<ActionResult<RestaurantTable>> {
  try {
    await requireUser();
    const table = await prisma.restaurantTable.update({ where: { id }, data: { status } });
    revalidatePath("/pos");
    revalidatePath("/dashboard/mesas");
    return { success: true, data: table };
  } catch (error) {
    console.error("Error actualizando estado de mesa:", error);
    return { success: false, error: "Error inesperado." };
  }
}
