export interface AppConfig {
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
}

const VALID_ENVS = new Set(['development', 'production', 'test']);

export function getAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const rawEnv = env.NODE_ENV ?? 'development';
  const nodeEnv = VALID_ENVS.has(rawEnv)
    ? (rawEnv as AppConfig['nodeEnv'])
    : (() => {
        throw new Error(`Invalid NODE_ENV "${rawEnv}". Expected development, production, or test.`);
      })();

  const rawPort = env.PORT ?? '3000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT "${rawPort}". Expected an integer between 1 and 65535.`);
  }

  return { nodeEnv, port };
}
