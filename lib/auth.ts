import { cookies } from "next/headers";
import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";

// Cookie configuration
const SESSION_COOKIE = "blinddate_session";

// Hash the anonymous session token
function hashToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

// Authenticated session type
export type AuthenticatedSession = {
  id: string;
  status: string;
  expiresAt: Date;
};

// Get the currently authenticated anonymous user
export async function getAuthenticatedSession(): Promise<AuthenticatedSession | null> {
  try {
    // Read cookies
    const cookieStore = await cookies();

    const sessionToken = cookieStore.get(SESSION_COOKIE)?.value;

    // No session cookie
    if (!sessionToken) {
      return null;
    }

    // Validate token format
    if (!/^[a-f0-9]{64}$/i.test(sessionToken)) {
      return null;
    }

    // Hash token before database lookup
    const tokenHash = hashToken(sessionToken);

    // Find session in database
    const session = await prisma.anonymousSession.findUnique({
      where: {
        tokenHash,
      },
      select: {
        id: true,
        status: true,
        expiresAt: true,
      },
    });

    // Session does not exist
    if (!session) {
      return null;
    }

    // Check session status
    if (session.status !== "ACTIVE") {
      return null;
    }

    // Check session expiry
    if (session.expiresAt <= new Date()) {
      return null;
    }

    // Return authenticated session
    return session;

  } catch (error) {
    console.error("Session authentication error:", error);
    return null;
  }
}