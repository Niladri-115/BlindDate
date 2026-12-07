import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

// Check whether a user accepts a particular gender.
function acceptsGender(
  interestedIn: string,
  gender: string
): boolean {
  return interestedIn === "Everyone" || interestedIn === gender;
}

// Check reciprocal gender compatibility.
function genderCompatible(
  userGender: string,
  userInterestedIn: string,
  candidateGender: string,
  candidateInterestedIn: string
): boolean {
  return (
    acceptsGender(userInterestedIn, candidateGender) &&
    acceptsGender(candidateInterestedIn, userGender)
  );
}

// Check reciprocal age compatibility.
function ageCompatible(
  userAge: number,
  userMinAge: number,
  userMaxAge: number,
  candidateAge: number,
  candidateMinAge: number,
  candidateMaxAge: number
): boolean {
  return (
    candidateAge >= userMinAge &&
    candidateAge <= userMaxAge &&
    userAge >= candidateMinAge &&
    userAge <= candidateMaxAge
  );
}

// Check whether connection preferences overlap.
function connectionCompatible(
  userConnections: string[],
  candidateConnections: string[]
): boolean {
  return userConnections.some((type) =>
    candidateConnections.includes(type)
  );
}

// Check whether two users are compatible.
function usersCompatible(
  user: any,
  candidate: any
): boolean {
  return (
    user.city.toLowerCase() === candidate.city.toLowerCase() &&
    genderCompatible(
      user.gender,
      user.interestedIn,
      candidate.gender,
      candidate.interestedIn
    ) &&
    ageCompatible(
      user.age,
      user.minAge,
      user.maxAge,
      candidate.age,
      candidate.minAge,
      candidate.maxAge
    ) &&
    connectionCompatible(
      user.connectionTypes,
      candidate.connectionTypes
    )
  );
}

// ======================================
// GET: FIND ONE COMPATIBLE CANDIDATE
// ======================================

export async function GET() {
  try {
    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const user = await prisma.userPreferences.findUnique({
      where: {
        sessionId: session.id,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User preferences not found." },
        { status: 404 }
      );
    }

    // Find users already rejected or considered.
    const previousDecisions =
      await prisma.matchDecision.findMany({
        where: {
          fromSessionId: session.id,
        },
        select: {
          toSessionId: true,
        },
      });

    const decidedIds = previousDecisions.map(
      (decision) => decision.toSessionId
    );

    // Find users blocked by either side.
    const blocks = await prisma.block.findMany({
      where: {
        OR: [
          { blockerId: session.id },
          { blockedId: session.id },
        ],
      },
      select: {
        blockerId: true,
        blockedId: true,
      },
    });

    const blockedIds = new Set<string>();

    blocks.forEach((block) => {
      blockedIds.add(block.blockerId);
      blockedIds.add(block.blockedId);
    });

    // NEW: Find users who already have active conversations.
    const activeSeats =
      await prisma.activeConversationSeat.findMany({
        select: {
          sessionId: true,
        },
      });

    const activeConversationUserIds = new Set(
      activeSeats.map((seat) => seat.sessionId)
    );

    // Find users already in active matches.
    const existingMatches = await prisma.match.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { userAId: session.id },
          { userBId: session.id },
        ],
      },
      select: {
        userAId: true,
        userBId: true,
      },
    });

    const matchedIds = existingMatches.map((match) =>
      match.userAId === session.id
        ? match.userBId
        : match.userAId
    );

    // Fetch active users.
    const candidates = await prisma.userPreferences.findMany({
      where: {
        sessionId: {
          not: session.id,
        },
        session: {
          status: "ACTIVE",
          expiresAt: {
            gt: new Date(),
          },
        },
      },
      include: {
        session: {
          select: {
            id: true,
          },
        },
      },
    });

    // Select the first compatible candidate.
    const candidate = candidates.find((person) => {
      const candidateId = person.sessionId;

      // Exclude users already considered.
      if (decidedIds.includes(candidateId)) {
        return false;
      }

      // Exclude blocked users.
      if (blockedIds.has(candidateId)) {
        return false;
      }

      // Exclude users already matched with the current user.
      if (matchedIds.includes(candidateId)) {
        return false;
      }

      // NEW: Exclude users already in an active conversation.
      if (activeConversationUserIds.has(candidateId)) {
        return false;
      }

      // Check compatibility.
      return usersCompatible(user, person);
    });

    if (!candidate) {
      return NextResponse.json({
        success: true,
        candidate: null,
        message: "No compatible users are available right now.",
      });
    }

    // Return only limited anonymous information.
    return NextResponse.json({
      success: true,
      candidate: {
        id: candidate.sessionId,
        age: candidate.age,
        gender: candidate.gender,
        city: candidate.city,
        connectionTypes: candidate.connectionTypes,
      },
    });

  } catch (error) {
    console.error("Matching GET error:", error);

    return NextResponse.json(
      { error: "Unable to find a match." },
      { status: 500 }
    );
  }
}

// ======================================
// POST: MATCH OR REJECT A CANDIDATE
// ======================================

export async function POST(request: NextRequest) {
  try {
    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const candidateId =
      typeof body.candidateId === "string"
        ? body.candidateId
        : "";

    const decision = body.decision;

    if (
      !candidateId ||
      candidateId === session.id ||
      !["MATCH", "REJECT"].includes(decision)
    ) {
      return NextResponse.json(
        { error: "Invalid matching request." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.userPreferences.findUnique({
        where: {
          sessionId: session.id,
        },
      });

      const candidate = await tx.userPreferences.findUnique({
        where: {
          sessionId: candidateId,
        },
        include: {
          session: true,
        },
      });

      if (
        !user ||
        !candidate ||
        candidate.session.status !== "ACTIVE" ||
        candidate.session.expiresAt <= new Date()
      ) {
        throw new Error("INVALID_CANDIDATE");
      }

      // Recheck compatibility on the server.
      if (!usersCompatible(user, candidate)) {
        throw new Error("INCOMPATIBLE_USERS");
      }

      // Check blocks in either direction.
      const block = await tx.block.findFirst({
        where: {
          OR: [
            {
              blockerId: session.id,
              blockedId: candidateId,
            },
            {
              blockerId: candidateId,
              blockedId: session.id,
            },
          ],
        },
      });

      if (block) {
        throw new Error("BLOCKED_USER");
      }

      // Save or update the user's decision.
      await tx.matchDecision.upsert({
        where: {
          fromSessionId_toSessionId: {
            fromSessionId: session.id,
            toSessionId: candidateId,
          },
        },
        update: {
          decision,
        },
        create: {
          fromSessionId: session.id,
          toSessionId: candidateId,
          decision,
        },
      });

      // Rejection never creates a match.
      if (decision === "REJECT") {
        return {
          matched: false,
          message: "Candidate rejected.",
        };
      }

      // Check whether the other user has also accepted.
      const reciprocalDecision =
        await tx.matchDecision.findUnique({
          where: {
            fromSessionId_toSessionId: {
              fromSessionId: candidateId,
              toSessionId: session.id,
            },
          },
        });

      if (reciprocalDecision?.decision !== "MATCH") {
        return {
          matched: false,
          message: "Your interest has been recorded.",
        };
      }

      // Store match IDs in a consistent order.
      const [userAId, userBId] = [
        session.id,
        candidateId,
      ].sort();

      // Create the mutual match.
      const mutualMatch = await tx.match.upsert({
        where: {
          userAId_userBId: {
            userAId,
            userBId,
          },
        },
        update: {},
        create: {
          userAId,
          userBId,
          status: "ACTIVE",
        },
      });

      return {
        matched: true,
        matchId: mutualMatch.id,
        message: "It's a mutual match!",
      };
    });

    return NextResponse.json({
      success: true,
      ...result,
    });

  } catch (error) {
    console.error("Matching POST error:", error);

    if (error instanceof Error) {
      if (error.message === "INVALID_CANDIDATE") {
        return NextResponse.json(
          { error: "Candidate is unavailable." },
          { status: 404 }
        );
      }

      if (error.message === "INCOMPATIBLE_USERS") {
        return NextResponse.json(
          { error: "These users are not compatible." },
          { status: 400 }
        );
      }

      if (error.message === "BLOCKED_USER") {
        return NextResponse.json(
          { error: "This user is unavailable." },
          { status: 403 }
        );
      }
    }

    return NextResponse.json(
      { error: "Unable to process your decision." },
      { status: 500 }
    );
  }
}