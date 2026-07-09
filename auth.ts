// actions/auth.ts
"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { verifyPassword, createSession, destroySession } from "@/lib/auth";
import type { ActionResult } from "@/lib/types";

export async function loginAction(
  username: string,
  password: string
): Promise<ActionResult<{ role: string }>> {
  try {
    if (!username.trim() || !password) {
      return { success: false, error: "Ingresa tu usuario y contraseña." };
    }

    const user = await prisma.user.findUnique({
      where: { username: username.trim().toLowerCase() },
    });

    if (!user || !user.isActive) {
      return { success: false, error: "Usuario o contraseña incorrectos." };
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return { success: false, error: "Usuario o contraseña incorrectos." };
    }

    await createSession(user.id);

    return { success: true, data: { role: user.role } };
  } catch (error) {
    console.error("Error en login:", error);
    return { success: false, error: "Error inesperado al iniciar sesión." };
  }
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
