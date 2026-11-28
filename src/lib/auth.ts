import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { connectDB } from "@/lib/mongodb";
import User from "@/models/User";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user.email) return false;

      await connectDB();
      await User.findOneAndUpdate(
        { email: user.email },
        {
          $set: {
            googleId: account.providerAccountId,
            name: user.name || "Traveler",
            image: user.image || "",
          },
        },
        { upsert: true, new: true }
      );

      return true;
    },

    async jwt({ token, user }) {
      if (user?.email || !token.userId) {
        const email = user?.email || token.email;
        if (email) {
          await connectDB();
          const dbUser = await User.findOne({ email }).select("_id").lean();
          if (dbUser) {
            token.userId = String(dbUser._id);
          }
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user && token.userId) {
        session.user.id = token.userId;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
