declare module "cors";
declare module "jsonwebtoken";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        role: string;
        organizationId?: number;
      };
    }
  }
}

export {};
