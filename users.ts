// actions/users.ts
"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireAdmin, hashPassword } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";
import type { Role, User } from "@prisma/client";

export interface CreateUserInput {
  name: string;
  username: string;
  password: string;
  role: Role;
}

export interface UpdateUserInput {
  id: string;
  name: string;
  username: string;
  role: Role;
  isActive: boolean;
  password?: string; // Si se envía, se actualiza la contraseña
}

export async function createUser(input: CreateUserInput): Promise<ActionResult<Omit<User, "passwordHash">>> {
  try {
    await requireAdmin();

    if (!input.name.trim() || !input.username.trim()) {
      return { success: false, error: "El nombre y el usuario son obligatorios." };
    }
    if (input.password.length < 6) {
      return { success: false, error: "La contraseña debe tener al menos 6 caracteres." };
    }

    const existing = await prisma.user.findUnique({
      where: { username: input.username.trim().toLowerCase() },
    });
    if (existing) {
      return { success: false, error: "Ese nombre de usuario ya está en uso." };
    }

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: {
        name: input.name.trim(),
        username: input.username.trim().toLowerCase(),
        passwordHash,
        role: input.role,
      },
    });

    revalidatePath("/dashboard/usuarios");
    const { passwordHash: _omit, ...safeUser } = user;
    return { success: true, data: safeUser };
  } catch (error) {
    console.error("Error creando usuario:", error);
    return { success: false, error: "Error inesperado al crear el usuario." };
  }
}

export async function updateUser(input: UpdateUserInput): Promise<ActionResult<Omit<User, "passwordHash">>> {
  try {
    const admin = await requireAdmin();

    if (!input.name.trim() || !input.username.trim()) {
      return { success: false, error: "El nombre y el usuario son obligatorios." };
    }

    // Evita que el admin se desactive a sí mismo por accidente y se quede sin acceso
    if (input.id === admin.id && !input.isActive) {
      return { success: false, error: "No puedes desactivar tu propio usuario." };
    }

    const data: {
      name: string;
      username: string;
      role: Role;
      isActive: boolean;
      passwordHash?: string;
    } = {
      name: input.name.trim(),
      username: input.username.trim().toLowerCase(),
      role: input.role,
      isActive: input.isActive,
    };

    if (input.password) {
      if (input.password.length < 6) {
        return { success: false, error: "La contraseña debe tener al menos 6 caracteres." };
      }
      data.passwordHash = await hashPassword(input.password);
    }

    const user = await prisma.user.update({ where: { id: input.id }, data });

    revalidatePath("/dashboard/usuarios");
    const { passwordHash: _omit, ...safeUser } = user;
    return { success: true, data: safeUser };
  } catch (error) {
    console.error("Error actualizando usuario:", error);
    return { success: false, error: "Error inesperado al actualizar el usuario." };
  }
}

export async function deleteUser(id: string): Promise<ActionResult<{ deleted: boolean }>> {
  try {
    const admin = await requireAdmin();
    if (id === admin.id) {
      return { success: false, error: "No puedes eliminar tu propio usuario." };
    }

    await prisma.user.delete({ where: { id } });
    revalidatePath("/dashboard/usuarios");
    return { success: true, data: { deleted: true } };
  } catch (error) {
    console.error("Error eliminando usuario:", error);
    return {
      success: false,
      error: "No se pudo eliminar. Puede que tenga turnos de caja asociados.",
    };
  }
}
