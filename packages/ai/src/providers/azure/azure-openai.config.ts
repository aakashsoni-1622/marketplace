
export interface AzureOpenAIConfig {
  endpoint: string;
  apiKey: string;
  apiVersion: string;
  chatDeployment: string;
  embeddingDeployment: string;
}

export const getAzureOpenAIConfig = (): AzureOpenAIConfig => {
  const {
    AZURE_OPENAI_ENDPOINT,
    AZURE_OPENAI_API_KEY,
    AZURE_OPENAI_API_VERSION,
    AZURE_OPENAI_CHAT_DEPLOYMENT,
    AZURE_OPENAI_EMBEDDING_DEPLOYMENT,
  } = process.env;

  const requiredVariables = {
    AZURE_OPENAI_ENDPOINT,
    AZURE_OPENAI_API_KEY,
    AZURE_OPENAI_API_VERSION,
    AZURE_OPENAI_CHAT_DEPLOYMENT,
    AZURE_OPENAI_EMBEDDING_DEPLOYMENT,
  };

  const missingVariables = Object.entries(requiredVariables)
    .filter(([, value]) => !value?.trim())
    .map(([key]) => key);

  if (missingVariables.length > 0) {
    throw new Error(
      `Missing Azure OpenAI environment variables: ${missingVariables.join(', ')}`,
    );
  }

  const endpoint = AZURE_OPENAI_ENDPOINT!.trim();

  if (!URL.canParse(endpoint) || !endpoint.startsWith('https://')) {
    throw new Error('Invalid AZURE_OPENAI_ENDPOINT');
  }

  return {
    endpoint: endpoint.replace(/\/+$/, ''),
    apiKey: AZURE_OPENAI_API_KEY!.trim(),
    apiVersion: AZURE_OPENAI_API_VERSION!.trim(),
    chatDeployment: AZURE_OPENAI_CHAT_DEPLOYMENT!.trim(),
    embeddingDeployment: AZURE_OPENAI_EMBEDDING_DEPLOYMENT!.trim(),
  };
};
