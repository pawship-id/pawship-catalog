import NextAuth, { DefaultSession, DefaultUser } from "next-auth";

// Extend User type
declare module "next-auth" {
  interface User extends DefaultUser {
    id: string;
    fullName: string;
    role: string;
    phoneVerified?: boolean;
  }

  interface Session {
    user: {
      id: string;
      fullName: string;
      role: string;
      /** LL-045: WhatsApp number proven by the customer */
      phoneVerified?: boolean;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    fullName: string;
    role: string;
    phoneVerified?: boolean;
  }
}
