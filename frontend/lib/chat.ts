import { personName } from "@/lib/people";
import type { Translations } from "@/messages/en";
import type { Conversation, Message } from "@/types/api";

/** What the server writes as the text of a photo that came without words. */
export const PHOTO_TEXT = "📷 Photo";

/** Who we talk to: the shop when we buy from one, otherwise the person. `gone`: they deleted their account. */
export function otherSide({ is_seller, shop, counterparty }: Conversation, t: Translations) {
  const gone = counterparty.is_deleted;
  return !is_seller && shop
    ? { name: shop.shop_name, picture: shop.logo_url, shop: true, href: `/shops/${shop.slug}`, gone }
    : { name: personName(counterparty, t), picture: counterparty.avatar_url, shop: false, href: `/profile/${counterparty.id}`, gone };
}

/** From our side of the chat. For a shop that is anybody on its team. */
export const isOurs = (message: Message, { is_seller, counterparty }: Conversation, userId: string) =>
  is_seller ? message.sender_id !== counterparty.id : message.sender_id === userId;

/** Both lists in one, each message once, oldest first. */
export function mergeMessages(a: Message[], b: Message[]): Message[] {
  const byId = new Map([...a, ...b].map((message) => [message.id, message]));
  return [...byId.values()].sort((x, y) => x.created_at.localeCompare(y.created_at));
}
