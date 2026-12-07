import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedSession } from "@/lib/auth";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // 1. Authenticate the current anonymous user
    const session = await getAuthenticatedSession();

    if (!session) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    // 2. Fetch only mutual matches belonging to this user
    const matches = await prisma.match.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { userAId: session.id },
          { userBId: session.id },
        ],
      },

      include: {
        userA: {
          include: {
            preferences: true,
          },
        },

        userB: {
          include: {
            preferences: true,
          },
        },

        conversation: {
          include: {
            messages: {
              orderBy: {
                createdAt: "desc",
              },
              take: 1,
            },
          },
        },
      },

      orderBy: {
        updatedAt: "desc",
      },
    });

    // 3. Prepare Inbox data
    const inbox = matches
      .filter((match) => {
        return (
          match.conversation !== null &&
          match.conversation.status === "ACTIVE"
        );
      })
      .map((match) => {
        const isUserA = match.userAId === session.id;

        const partner = isUserA
          ? match.userB
          : match.userA;

        const conversation = match.conversation!;

        const lastMessage =
          conversation.messages[0] ?? null;

        return {
          matchId: match.id,

          conversationId: conversation.id,

          partner: {
            age: partner.preferences?.age ?? null,
            gender: partner.preferences?.gender ?? null,
          },

          lastMessage: lastMessage
            ? {
                content:
                  lastMessage.messageType === "IMAGE"
                    ? "Image"
                    : lastMessage.content,

                messageType: lastMessage.messageType,

                sentByMe:
                  lastMessage.senderSessionId === session.id,

                createdAt: lastMessage.createdAt,
              }
            : null,

          matchedAt: match.createdAt,

          updatedAt: match.updatedAt,
        };
      });

    // 4. Return Inbox response
    return NextResponse.json({
      success: true,
      matches: inbox,
    });

  } catch (error) {
    console.error("INBOX API ERROR:", error);

    return NextResponse.json(
      { error: "Unable to load your inbox." },
      { status: 500 }
    );
  }
}