import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

function acceptsGender(interestedIn: string, gender: string) {
  return interestedIn === "Everyone" || interestedIn === gender;
}

function usersCompatible(user: any, candidate: any) {
  const genderCompatible =
    acceptsGender(user.interestedIn, candidate.gender) &&
    acceptsGender(candidate.interestedIn, user.gender);

  const ageCompatible =
    candidate.age >= user.minAge &&
    candidate.age <= user.maxAge &&
    user.age >= candidate.minAge &&
    user.age <= candidate.maxAge;

  const connectionCompatible = user.connectionTypes.some(
    (type: string) => candidate.connectionTypes.includes(type)
  );

  const locationCompatible =
    user.city.trim().toLowerCase() ===
    candidate.city.trim().toLowerCase();

  return (
    genderCompatible &&
    ageCompatible &&
    connectionCompatible &&
    locationCompatible
  );
}

// ======================================
// GET: RETRIEVE ACTIVE CONVERSATION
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

    const seat = await prisma.activeConversationSeat.findUnique({
      where: {
        sessionId: session.id,
      },
      include: {
        conversation: {
          include: {
            participantA: {
              select: {
                id: true,
                preferences: {
                  select: {
                    age: true,
                    gender: true,
                    city: true,
                  },
                },
              },
            },
            participantB: {
              select: {
                id: true,
                preferences: {
                  select: {
                    age: true,
                    gender: true,
                    city: true,
                  },
                },
              },
            },
            messages: {
              orderBy: {
                createdAt: "desc",
              },
              take: 50,
              select: {
                id: true,
                senderSessionId: true,
                content: true,
                messageType: true,
                storagePath: true,
                createdAt: true,
              },
            },
          },
        },
      },
    });

    if (!seat || seat.conversation.status !== "ACTIVE") {
      return NextResponse.json({
        success: true,
        conversation: null,
      });
    }

    const conversation = seat.conversation;

    const otherParticipant =
      conversation.participantAId === session.id
        ? conversation.participantB
        : conversation.participantA;

    return NextResponse.json({
      success: true,
      conversation: {
        id: conversation.id,
        status: conversation.status,
        createdAt: conversation.createdAt,
        candidate: otherParticipant,
        messages: [...conversation.messages].reverse(),
      },
    });
  } catch (error) {
    console.error("Conversation GET error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve conversation." },
      { status: 500 }
    );
  }
}

// ======================================
// POST: CREATE ANONYMOUS CONVERSATION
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
        ? body.candidateId.trim()
        : "";

    if (!candidateId || candidateId === session.id) {
      return NextResponse.json(
        { error: "Invalid candidate." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const currentUser = await tx.userPreferences.findUnique({
        where: {
          sessionId: session.id,
        },
      });

      const candidate = await tx.userPreferences.findUnique({
        where: {
          sessionId: candidateId,
        },
        include: {
          session: {
            select: {
              id: true,
              status: true,
              expiresAt: true,
            },
          },
        },
      });

      if (
        !currentUser ||
        !candidate ||
        candidate.session.status !== "ACTIVE" ||
        candidate.session.expiresAt <= new Date()
      ) {
        throw new Error("INVALID_CANDIDATE");
      }

      if (!usersCompatible(currentUser, candidate)) {
        throw new Error("INCOMPATIBLE_USERS");
      }

      // Check whether either participant has blocked the other.
      const existingBlock = await tx.block.findFirst({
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

      if (existingBlock) {
        throw new Error("BLOCKED_USER");
      }

      // A rejected pair cannot start another conversation.
      const rejection = await tx.matchDecision.findFirst({
        where: {
          decision: "REJECT",
          OR: [
            {
              fromSessionId: session.id,
              toSessionId: candidateId,
            },
            {
              fromSessionId: candidateId,
              toSessionId: session.id,
            },
          ],
        },
      });

      if (rejection) {
        throw new Error("CANDIDATE_REJECTED");
      }

      // Prevent conversations with an already matched user.
      const [userAId, userBId] = [session.id, candidateId].sort();

      const existingMatch = await tx.match.findFirst({
        where: {
          userAId,
          userBId,
          status: "ACTIVE",
        },
      });

      if (existingMatch) {
        throw new Error("ALREADY_MATCHED");
      }

      // Check whether either user already has an active conversation.
      const existingSeat = await tx.activeConversationSeat.findFirst({
        where: {
          sessionId: {
            in: [session.id, candidateId],
          },
        },
      });

      if (existingSeat) {
        throw new Error("ACTIVE_CONVERSATION_EXISTS");
      }

      // Create the conversation.
      const conversation = await tx.conversation.create({
        data: {
          participantAId: session.id,
          participantBId: candidateId,
          status: "ACTIVE",
        },
      });

      // Reserve both participants.
      // The unique sessionId constraint prevents double booking.
      await tx.activeConversationSeat.createMany({
        data: [
          {
            sessionId: session.id,
            conversationId: conversation.id,
          },
          {
            sessionId: candidateId,
            conversationId: conversation.id,
          },
        ],
      });

      return conversation;
    });

    return NextResponse.json({
      success: true,
      message: "Anonymous conversation started.",
      conversation: result,
    });
  } catch (error) {
    console.error("Conversation POST error:", error);

    if (error instanceof Error) {
      const errors: Record<string, { message: string; status: number }> = {
        INVALID_CANDIDATE: {
          message: "Candidate is unavailable.",
          status: 404,
        },
        INCOMPATIBLE_USERS: {
          message: "These users are not compatible.",
          status: 400,
        },
        BLOCKED_USER: {
          message: "This user is unavailable.",
          status: 403,
        },
        CANDIDATE_REJECTED: {
          message: "This candidate is no longer available.",
          status: 403,
        },
        ALREADY_MATCHED: {
          message: "You are already connected with this user.",
          status: 409,
        },
        ACTIVE_CONVERSATION_EXISTS: {
          message: "One of the users already has an active conversation.",
          status: 409,
        },
      };

      const knownError = errors[error.message];

      if (knownError) {
        return NextResponse.json(
          { error: knownError.message },
          { status: knownError.status }
        );
      }

      if (
        (error as { code?: string }).code === "P2002"
      ) {
        return NextResponse.json(
          {
            error:
              "One of the users has already started another conversation.",
          },
          { status: 409 }
        );
      }
    }

    return NextResponse.json(
      { error: "Unable to start conversation." },
      { status: 500 }
    );
  }
}