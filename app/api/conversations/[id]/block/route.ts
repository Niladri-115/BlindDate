import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

export async function POST(
  request: NextRequest,
  context: Context
) {
  try {
    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    await prisma.$transaction(async (tx) => {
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

      // Save the block.
      await tx.block.upsert({
        where: {
          blockerId_blockedId: {
            blockerId: session.id,
            blockedId: otherId,
          },
        },
        update: {},
        create: {
          blockerId: session.id,
          blockedId: otherId,
        },
      });

      // End the conversation.
      await tx.conversation.update({
        where: { id },
        data: {
          status: "ENDED",
          endedById: session.id,
          endedReason: "BLOCKED",
          endedAt: new Date(),
        },
      });

      // Release both participants.
      await tx.activeConversationSeat.deleteMany({
        where: {
          conversationId: id,
        },
      });

      // Mark an existing match as blocked.
      await tx.match.updateMany({
        where: {
          conversationId: id,
        },
        data: {
          status: "BLOCKED",
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "User blocked successfully.",
    });

  } catch (error) {
    console.error("Block API error:", error);

    if (
      error instanceof Error &&
      error.message === "CONVERSATION_UNAVAILABLE"
    ) {
      return NextResponse.json(
        { error: "Conversation is no longer active." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: "Unable to block this user." },
      { status: 500 }
    );
  }
}