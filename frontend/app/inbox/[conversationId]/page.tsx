import { Chat } from "@/components/chat/Chat";

export default async function ChatPage({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  return <Chat key={conversationId} id={conversationId} />;
}
