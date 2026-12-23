import type {MockChannel} from '../channel';
import {conversationChannels} from './conversations';
import {publicChatChannels} from './publicChats';
import {roomChannels} from './rooms';

/** 새 영역이면 이 폴더에 파일을 만들고 여기에 넣는다. */
export const channels: MockChannel[] = [...conversationChannels, ...roomChannels, ...publicChatChannels];
