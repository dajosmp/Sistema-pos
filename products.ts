// actions/products.ts
"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import type { CreateProductInput, UpdateProductInput, ActionResult } from "@/lib/types";
import type { Product } from "@prisma/client";

function validateProductInput(input: CreateProductInput): string | null {
  if (!input.name || input.name.trim().length < 2) {
    return "El nombre del producto debe tener al menos 2 caracteres.";
  }
  if (input.price === undefined || input.price < 0) {
    return "El precio debe ser un número mayor o igual a 0.";
  }
  if (!input.category || input.category.trim().length === 0) {
    return "La categoría es obligatoria.";
  }
  if (input.stock !== undefined && input.stock !== null && input.stock < 0) {
    return "El stock no puede ser negativo.";
  }
  return null;
}

export async function createProduct(
  input: CreateProductInput
): Promise<ActionResult<Product>> {
  try {
    const validationError = validateProductInput(input);
    if (validationError) return { success: false, error: validationError };

    const product = await prisma.product.create({
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        price: input.price,
        category: input.category.trim(),
        imageUrl: input.imageUrl?.trim() || null,
        stock: input.stock ?? null,
      },
    });

    revalidatePath("/dashboard/productos");
    revalidatePath("/pos");

    return { success: true, data: product };
  } catch (error) {
    console.error("Error creando producto:", error);
    return { success: false, error: "Error inesperado al crear el producto." };
  }
}

export async function updateProduct(
  input: UpdateProductInput
): Promise<ActionResult<Product>> {
  try {
    const validationError = validateProductInput(input);
    if (validationError) return { success: false, error: validationError };

    const existing = await prisma.product.findUnique({ where: { id: input.id } });
    if (!existing) return { success: false, error: "El producto no existe." };

    const product = await prisma.product.update({
      where: { id: input.id },
      data: {
        name: input.name.trim(),
        description: input.description?.trim() || null,
        price: input.price,
        category: input.category.trim(),
        imageUrl: input.imageUrl?.trim() || null,
        stock: input.stock ?? null,
        isActive: input.isActive,
      },
    });

    revalidatePath("/dashboard/productos");
    revalidatePath("/pos");

    return { success: true, data: product };
  } catch (error) {
    console.error("Error actualizando producto:", error);
    return { success: false, error: "Error inesperado al actualizar el producto." };
  }
}

/**
 * Elimina un producto. Si ya fue usado en alguna orden, se hace
 * soft-delete (isActive = false) para no romper el historial de ventas.
 * Si nunca se usó, se elimina físicamente.
 */
export async function deleteProduct(id: string): Promise<ActionResult<{ softDeleted: boolean }>> {
  try {
    const usedInOrders = await prisma.orderItem.findFirst({
      where: { productId: id },
    });

    if (usedInOrders) {
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      revalidatePath("/dashboard/productos");
      revalidatePath("/pos");
      return { success: true, data: { softDeleted: true } };
    }

    await prisma.product.delete({ where: { id } });
    revalidatePath("/dashboard/productos");
    revalidatePath("/pos");
    return { success: true, data: { softDeleted: false } };
  } catch (error) {
    console.error("Error eliminando producto:", error);
    return { success: false, error: "Error inesperado al eliminar el producto." };
  }
}

export async function toggleProductActive(
  id: string,
  isActive: boolean
): Promise<ActionResult<Product>> {
  try {
    const product = await prisma.product.update({
      where: { id },
      data: { isActive },
    });
    revalidatePath("/dashboard/productos");
    revalidatePath("/pos");
    return { success: true, data: product };
  } catch (error) {
    console.error("Error cambiando disponibilidad:", error);
    return { success: false, error: "Error inesperado." };
  }
}
