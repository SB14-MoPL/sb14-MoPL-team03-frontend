import {db} from '../../db';
import {isValidContent, sendDirectMessage} from '../../directMessages';
import {onPublish, onSubscribe} from '../channel';

const findMine = (conversationId: string | undefined, userId: string) =>
  db.conversations.find(({id, userIds}) => id === conversationId && userIds.includes(userId));

export const conversationChannels = [
  onSubscribe(
    '/sub/conversations/:conversationId/direct-messages',
    ({connection, params}) => !!findMine(params.conversationId, connection.user.id),
  ),
  onPublish<{content: string}>(
    '/pub/conversations/:conversationId/direct-messages',
    ({connection, params, body: {content}}) => {
      const conversation = findMine(params.conversationId, connection.user.id);
      if (conversation && isValidContent(content)) sendDirectMessage(conversation, connection.user.id, content);
    },
  ),
];
