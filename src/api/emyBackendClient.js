import authAdapter, { getUser, updateUser } from '@/api/supabaseAdapters/authAdapter';
import {
  createConversation,
  deleteConversation,
  listConversations,
  updateConversation,
} from '@/api/supabaseAdapters/conversationAdapter';
import {
  createProject,
  deleteProject,
  listProjectConversations,
  listProjects,
  updateProject,
} from '@/api/supabaseAdapters/projectAdapter';
import { invokeFunction } from '@/api/supabaseAdapters/functionAdapter';
import { uploadFile } from '@/api/supabaseAdapters/uploadAdapter';

export const emyApi = {
  auth: authAdapter,
  entities: {
    User: {
      get: getUser,
      update: updateUser,
    },
    Conversation: {
      list: listConversations,
      create: createConversation,
      update: updateConversation,
      delete: deleteConversation,
    },
    Project: {
      list: listProjects,
      create: createProject,
      update: updateProject,
      delete: deleteProject,
      listConversations: listProjectConversations,
    },
  },
  functions: {
    invoke: invokeFunction,
  },
  integrations: {
    Core: {
      UploadFile: uploadFile,
    },
  },
};

export default emyApi;
