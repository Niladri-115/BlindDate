import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

const ALLOWED_REASONS = [
  "HARASSMENT",
  "INAPPROPRIATE_CONTENT",
  "THREATS",
  "SPAM",
  "IMPERSONATION",
  "OTHER",
];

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
    const body = await request.json();

    const reason =
      typeof body.reason === "string"
        ? body.reason.trim().toUpperCase()
        : "";

    const details =
      typeof body.details === "string"
        ? body.details.trim()
        : null;

    if (!ALLOWED_REASONS.includes(reason)) {
      return NextResponse.json(
        { error: "Please select a valid report reason." },
        { status: 400 }
      );
    }

    if (details && details.length > 1000) {
      return NextResponse.json(
        { error: "Report details cannot exceed 1000 characters." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // Verify conversation and participant.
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

      const reportedId =
        conversation.participantAId === session.id
          ? conversation.participantBId
          : conversation.participantAId;

      // Save the report.
      const report = await tx.report.create({
        data: {
          reporterId: session.id,
          reportedId,
          reason,
          details: details || null,
        },
      });

      // Automatically block the reported user.
      await tx.block.upsert({
        where: {
          blockerId_blockedId: {
            blockerId: session.id,
            blockedId: reportedId,
          },
        },
        update: {},
        create: {
          blockerId: session.id,
          blockedId: reportedId,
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

      // Release both users.
      await tx.activeConversationSeat.deleteMany({
        where: { conversationId: id },
      });

      // Close any associated match.
      await tx.match.updateMany({
        where: { conversationId: id },
        data: { status: "BLOCKED" },
      });

      return report;
    });

    return NextResponse.json({
      success: true,
      message: "Report submitted. This user has been blocked successfully.",
      reportId: result.id,
      blocked: true,
    });

  } catch (error) {
    console.error("REPORT AND BLOCK ERROR:", error);

    if (
      error instanceof Error &&
      error.message === "CONVERSATION_UNAVAILABLE"
    ) {
      return NextResponse.json(
        { error: "This conversation is no longer available." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        error: "Unable to submit report. Please try again.",
        details:
          process.env.NODE_ENV === "development"
            ? error instanceof Error
              ? error.message
              : String(error)
            : undefined,
      },
      { status: 500 }
    );
  }
}