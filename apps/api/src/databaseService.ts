import bcrypt from "bcryptjs";
import { prisma } from "./prisma";

const SALT_ROUNDS = 12;

export class DatabaseService {
  static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
  }

  static async verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }

  static async createUser(
    name: string | null,
    email: string,
    password: string,
    role: "candidate" | "recruiter" | "super-admin" = "candidate",
  ) {
    const roleMap = {
      candidate: "CANDIDATE",
      recruiter: "RECRUITER",
      "super-admin": "SUPER_ADMIN",
    } as const;

    return prisma.user.create({
      data: {
        name,
        email,
        password: await DatabaseService.hashPassword(password),
        role: roleMap[role],
      },
    });
  }
}

export default DatabaseService;
