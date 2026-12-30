import { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import User from "@/lib/models/User";
import { OtpCode } from "@/lib/models/AuthCode";
import bcrypt from "bcryptjs";
import dbConnect from "@/lib/mongodb";
import { hashSecret } from "@/lib/auth-otp";

// NOTE: kept outside the route handler file because Next.js only allows a
// route file to export route fields (GET, POST, ...)
export const authOptions: AuthOptions = {
  // BO 28 Dec 2026: no password for customers, so they stay logged in on their device for 90 days (renewed on every visit)
  session: { strategy: "jwt", maxAge: 90 * 24 * 60 * 60 },
  providers: [
    // Email + password: staff only, at /login?staff=1 (BO 28 Dec 2026: customers use the email code).
    CredentialsProvider({
      id: "credentials",
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials) {
          throw new Error("Please input data");
        }

        await dbConnect();

        const user = await User.findOne({ email: credentials.email }).select("+password");
        if (!user) throw new Error("Invalid email or password.");
        // LL-040: accounts made with the email code have no password
        if (!user.password) throw new Error("This account logs in with an email code, not a password.");

        const isMatch = await bcrypt.compare(credentials!.password, user.password);
        if (!isMatch) throw new Error("Invalid email or password.");

        return {
          id: user._id.toString(),
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          phoneVerified: !!user.phoneVerifiedAt,
        };
      },
    }),
    // LL-043: passwordless. Exchanges the one-time token from
    // /api/auth/otp/verify (valid 5 minutes, usable once) for a session.
    CredentialsProvider({
      id: "email-otp",
      name: "Email code",
      credentials: { token: { label: "Token", type: "text" } },
      async authorize(credentials) {
        const token = credentials?.token;
        if (!token) throw new Error("Code expired. Please ask for a new one.");
        await dbConnect();
        const otp = await OtpCode.findOneAndUpdate(
          {
            loginTokenHash: hashSecret(token),
            loginTokenExpiresAt: { $gt: new Date() },
            consumedAt: null,
          },
          { $set: { consumedAt: new Date() } },
          { new: true },
        );
        if (!otp?.userId) throw new Error("Code expired. Please ask for a new one.");
        const user = await User.findById(otp.userId);
        if (!user) throw new Error("Code expired. Please ask for a new one.");
        return {
          id: user._id.toString(),
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          phoneVerified: !!user.phoneVerifiedAt,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.fullName = user.fullName;
        token.role = user.role;
        token.phoneVerified = !!user.phoneVerified;
      }
      // client calls session.update() after WhatsApp verification (LL-045)
      if (trigger === "update" && token.id) {
        await dbConnect();
        const fresh = await User.findById(token.id).select("fullName role phoneVerifiedAt");
        if (fresh) {
          token.fullName = fresh.fullName;
          token.role = fresh.role;
          token.phoneVerified = !!fresh.phoneVerifiedAt;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.fullName = token.fullName as string;
        session.user.role = token.role as string;
        session.user.phoneVerified = !!token.phoneVerified;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
};
