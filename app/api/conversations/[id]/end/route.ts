import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

export async function POST(
  _request: Request,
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

      await tx.conversation.update({
        where: { id },
        data: {
          status: "ENDED",
          endedById: session.id,
          endedReason: "USER_ENDED",
          endedAt: new Date(),
        },
      });

      await tx.activeConversationSeat.deleteMany({
        where: { conversationId: id },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Conversation ended successfully.",
    });

  } catch (error) {
    console.error("END CHAT ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "CONVERSATION_UNAVAILABLE"
    ) {
      return NextResponse.json(
        { error: "This conversation is no longer active." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: "Unable to end conversation." },
      { status: 500 }
    );
  }
}