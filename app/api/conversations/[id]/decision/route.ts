import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

type Decision = "MATCH" | "REJECT";

export async function POST(
  request: NextRequest,
  context: Context
) {
  try {
    // 1. Authenticate user
    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    // 2. Get conversation ID
    const { id } = await context.params;

    // 3. Validate decision
    const body = await request.json();

    const decision = body.decision as Decision;

    if (!["MATCH", "REJECT"].includes(decision)) {
      return NextResponse.json(
        { error: "Invalid decision." },
        { status: 400 }
      );
    }

    // 4. Process decision transactionally
    const result = await prisma.$transaction(async (tx) => {

      // Verify active conversation and participant.
      const conversation = await tx.conversation.findFirst({
        where: {
          id,
          status: "ACTIVE",
          OR: [
            { participantAId: session.id },
            { participantBId: session.id },
          ],
        },
      });

      if (!conversation) {
        throw new Error("CONVERSATION_UNAVAILABLE");
      }

      const otherId =
        conversation.participantAId === session.id
          ? conversation.participantBId
          : conversation.participantAId;

      // Check whether either user has blocked the other.
      const block = await tx.block.findFirst({
        where: {
          OR: [
            {
              blockerId: session.id,
              blockedId: otherId,
            },
            {
              blockerId: otherId,
              blockedId: session.id,
            },
          ],
        },
      });

      if (block) {
        throw new Error("BLOCKED");
      }

      // 5. Save this user's decision.
      await tx.matchDecision.upsert({
        where: {
          fromSessionId_toSessionId: {
            fromSessionId: session.id,
            toSessionId: otherId,
          },
        },
        update: {
          decision,
        },
        create: {
          fromSessionId: session.id,
          toSessionId: otherId,
          decision,
        },
      });

      // ======================================
      // REJECT
      // ======================================

      if (decision === "REJECT") {

        await tx.conversation.update({
          where: {
            id,
          },
          data: {
            status: "ENDED",
            endedById: session.id,
            endedReason: "REJECTED",
            endedAt: new Date(),
          },
        });

        // Release both participants.
        await tx.activeConversationSeat.deleteMany({
          where: {
            conversationId: id,
          },
        });

        return {
          matched: false,
          ended: true,
          message: "Conversation rejected successfully.",
        };
      }

      // ======================================
      // MATCH
      // ======================================

      // Check the other participant's decision.
      const otherDecision =
        await tx.matchDecision.findUnique({
          where: {
            fromSessionId_toSessionId: {
              fromSessionId: otherId,
              toSessionId: session.id,
            },
          },
        });

      // Only one person has selected Match.
      // Keep the conversation open.
      if (!otherDecision || otherDecision.decision !== "MATCH") {
        return {
          matched: false,
          ended: false,
          message: "Your interest has been recorded.",
        };
      }

      // ======================================
      // MUTUAL MATCH
      // ======================================

      const [userAId, userBId] = [
        session.id,
        otherId,
      ].sort();

      // Check for an existing match.
      const existingMatch = await tx.match.findFirst({
        where: {
          userAId,
          userBId,
        },
      });

      if (existingMatch) {
        await tx.match.update({
          where: {
            id: existingMatch.id,
          },
          data: {
            conversationId: id,
            status: "ACTIVE",
          },
        });
      } else {
        await tx.match.create({
          data: {
            userAId,
            userBId,
            conversationId: id,
            status: "ACTIVE",
          },
        });
      }

      return {
        matched: true,
        ended: false,
        message: "It's a mutual match!",
      };
    });

    return NextResponse.json({
      success: true,
      ...result,
    });

  } catch (error) {
    console.error("Decision API error:", error);

    if (error instanceof Error) {
      if (error.message === "CONVERSATION_UNAVAILABLE") {
        return NextResponse.json(
          { error: "This conversation is no longer active." },
          { status: 404 }
        );
      }

      if (error.message === "BLOCKED") {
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